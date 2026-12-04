import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { GroupService } from '../../services/group.service';
import { Group, SubGroup } from '../../models/group-subgroup';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-admin-accounts', standalone: true, imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <header><small>ADMINISTRATION</small><h1>Administrators</h1><p>Create an administrator for an assigned group or subgroup.</p></header>
      <article>
        <h2>Create administrator</h2>
        <p>Give the new administrator their credentials securely.</p>
        @if (message()) { <p role="status">{{ message() }}</p> }
        @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
        <form [formGroup]="form" (ngSubmit)="submit()">
          <label>Administrator type
            <select formControlName="role">
              @if (isSuper) { <option value="GROUP_ADMIN">Group admin</option> }
              <option value="SUBGROUP_ADMIN">Subgroup admin</option>
            </select>
          </label>
          <label>Group
            <select formControlName="portalId"><option [ngValue]="null">Select group</option>
              @for (g of groups(); track g.portal_id) { <option [ngValue]="g.portal_id">{{ g.portal_name }}</option> }
            </select>
          </label>
          @if (form.controls.role.value === 'SUBGROUP_ADMIN') {
            <label>Subgroup <select formControlName="subgroupId"><option [ngValue]="null">Select subgroup</option>
              @for (s of subgroups(); track s.id) { @if (s.portal_id === form.controls.portalId.value) { <option [ngValue]="s.id">{{ s.user_type_name }}</option> } }
            </select></label>
          }
          <label>Login ID <input formControlName="userId" maxlength="15" autocomplete="off"></label>
          <label>Name <input formControlName="userName" maxlength="50" autocomplete="off"></label>
          <label>Password <input type="password" formControlName="password" autocomplete="new-password"><small>At least 12 characters.</small></label>
          <button type="submit" [disabled]="saving()">{{ saving() ? 'Creating...' : 'Create administrator' }}</button>
        </form>
      </article>
    </section>`,
  styles: [`.page{padding:24px;color:#17483e}header,article{background:white;border:1px solid #dcebe5;border-radius:20px;padding:26px;margin-bottom:20px}small{color:#008b70}h1{margin:8px 0}p{color:#648276}form{display:grid;gap:16px;max-width:520px}label{display:grid;gap:6px;font-weight:600}input,select{padding:10px;border:1px solid #bdd4ca;border-radius:8px;font:inherit}button{background:#00896c;color:white;border:0;border-radius:8px;padding:12px;cursor:pointer}button:disabled{opacity:.6}.error{color:#ac3333}`]
})
export class AdminAccountsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly groupService = inject(GroupService);
  readonly isSuper = (localStorage.getItem('Role') || '').toUpperCase() === 'ADM';
  readonly groups = signal<Group[]>([]); readonly subgroups = signal<SubGroup[]>([]);
  readonly saving = signal(false); readonly message = signal(''); readonly error = signal('');
  readonly form = this.fb.group({
    role: this.fb.nonNullable.control(this.isSuper ? 'GROUP_ADMIN' : 'SUBGROUP_ADMIN'),
    portalId: this.fb.control<number | null>(null, Validators.required),
    subgroupId: this.fb.control<number | null>(null),
    userId: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(3), Validators.maxLength(15)]),
    userName: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(50)]),
    password: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(12), Validators.maxLength(128)])
  });
  ngOnInit(): void {
    this.groupService.getGroupManagement().subscribe({
      next: r => { this.groups.set((r.data?.groups || []).filter(g => g.is_active === 'Y')); this.subgroups.set((r.data?.sub_groups || []).filter(s => s.is_active === 'Y')); },
      error: () => this.error.set('Unable to load your groups.')
    });
  }
  submit(): void {
    const value = this.form.getRawValue();
    if (this.form.invalid || !value.userId.trim() || !value.userName.trim() || (value.role === 'SUBGROUP_ADMIN' && !value.subgroupId)) {
      this.error.set('Complete all required fields and use a password of at least 12 characters.'); return;
    }
    this.saving.set(true); this.error.set(''); this.message.set('');
    this.http.post(`${environment.apiUrl}/admin-hierarchy/accounts`, { ...value, subgroupId: value.role === 'GROUP_ADMIN' ? null : value.subgroupId }).subscribe({
      next: () => { this.saving.set(false); this.message.set('Administrator created.'); this.form.controls.password.reset(''); },
      error: e => { this.saving.set(false); this.error.set(e?.error?.message || 'Unable to create administrator.'); }
    });
  }
}
