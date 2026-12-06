import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { GroupService } from '../../services/group.service';
import { Group, SubGroup } from '../../models/group-subgroup';
import { environment } from '../../../environments/environment';

// You can move this interface to src/app/models/admin-account.ts later.
export interface AdminAccount {
  adminAssignmentId: number;
  userLoginId: number;
  userId: string;
  userName: string;
  adminRole: string;
  portalId: number | null;
  portalName: string | null;
  subgroupId: number | null;
  subgroupName: string | null;
  isActive: boolean;
  createdAt: string;
}

interface CoordinatorOption {
  officerId: number;
  ec: string;
  officerName: string;
  designation: string | null;
  placeOfPosting: string | null;
  mobileNo: string | null;
  emailAddress: string | null;
}

@Component({
  selector: 'app-admin-accounts', standalone: true, imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <small>ADMINISTRATION</small>
          <h1>Administrators</h1>
          <p>Create an administrator for an assigned group or subgroup.</p>
        </div>
        <button type="button" class="btn-primary" (click)="openModal()">+ Create administrator</button>
      </header>

      @if (message()) { <p class="success" role="status">{{ message() }}</p> }

      <article class="card">
        <div class="card-head">
          <h2>All administrators</h2>
          <button type="button" class="btn-secondary" (click)="loadAdmins()" [disabled]="loading()">
            {{ loading() ? 'Loading...' : 'Refresh' }}
          </button>
        </div>

        @if (listError()) { <p role="alert" class="error">{{ listError() }}</p> }

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>User ID</th>
                <th>Name</th>
                <th>Role</th>
                <th>Group</th>
                <th>Subgroup</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              @for (a of admins(); track a.adminAssignmentId; let i = $index) {
                <tr>
                  <td>{{ i + 1 }}</td>
                  <td>{{ a.userId }}</td>
                  <td>{{ a.userName || '—' }}</td>
                  <td><span class="badge role">{{ roleLabel(a.adminRole) }}</span></td>
                  <td>{{ a.portalName || '—' }}</td>
                  <td>{{ a.subgroupName || '—' }}</td>
                  <td>
                    <span class="badge" [class.active]="a.isActive" [class.inactive]="!a.isActive">
                      {{ a.isActive ? 'Active' : 'Inactive' }}
                    </span>
                  </td>
                  <td>{{ a.createdAt | date:'dd MMM yyyy, hh:mm a' }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="empty">
                    {{ loading() ? 'Loading administrators...' : 'No administrators found.' }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </article>

      @if (showModal()) {
        <div class="backdrop" (click)="closeModal()">
          <div class="modal" role="dialog" aria-modal="true" aria-labelledby="adminModalTitle" (click)="$event.stopPropagation()">
            <div class="modal-head">
              <div>
                <h2 id="adminModalTitle">Create administrator</h2>
                <p>Give the new administrator their credentials securely.</p>
              </div>
              <button type="button" class="close" aria-label="Close" (click)="closeModal()">&times;</button>
            </div>

            @if (error()) { <p role="alert" class="error">{{ error() }}</p> }

            <form [formGroup]="form" (ngSubmit)="submit()">
              <label>Administrator type
                <select formControlName="role" (change)="form.controls.subgroupId.setValue(null)">
                  @if (isSuper) { <option value="GROUP_ADMIN">Group admin</option> }
                  <option value="SUBGROUP_ADMIN">Subgroup admin</option>
                </select>
              </label>
              <label>Group
                <select formControlName="portalId" (change)="onPortalChange()">
                  <option [ngValue]="null">Select group</option>
                  @for (g of groups(); track g.portal_id) { <option [ngValue]="g.portal_id">{{ g.portal_name }}</option> }
                </select>
              </label>
              <label>Coordinator
                <select formControlName="coordinatorOfficerId" [disabled]="!form.controls.portalId.value || loadingCoordinators()" required>
                  <option [ngValue]="null">
                    {{ loadingCoordinators() ? 'Loading coordinators...' : 'Select coordinator' }}
                  </option>
                  @for (coordinator of coordinators(); track coordinator.officerId) {
                    <option [ngValue]="coordinator.officerId">
                      {{ coordinator.officerName }}{{ coordinator.designation ? ' — ' + coordinator.designation : '' }}
                    </option>
                  }
                </select>
                @if (coordinatorError()) { <small class="error">{{ coordinatorError() }}</small> }
              </label>
              @if (form.controls.role.value === 'SUBGROUP_ADMIN') {
                <label>Subgroup
                  <select formControlName="subgroupId">
                    <option [ngValue]="null">Select subgroup</option>
                    @for (s of subgroups(); track s.id) {
                      @if (s.portal_id === form.controls.portalId.value) { <option [ngValue]="s.id">{{ s.user_type_name }}</option> }
                    }
                  </select>
                </label>
              }
              <label>UserName
                <input formControlName="userId" maxlength="20" autocomplete="username">
              </label>

              <div class="actions">
                <button type="button" class="btn-secondary" (click)="closeModal()" [disabled]="saving()">Cancel</button>
                <button type="submit" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Creating...' : 'Create administrator' }}</button>
              </div>
            </form>
          </div>
        </div>
      }
    </section>`,
  styles: [`
    .page{padding:24px;color:#17483e}
    .page-header,.card{background:white;border:1px solid #dcebe5;border-radius:20px;padding:26px;margin-bottom:20px}
    .page-header{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
    small{color:#008b70}
    h1{margin:8px 0}
    p{color:#648276}
    .success{background:#e6f6f0;border:1px solid #bfe3d6;color:#0b6b54;padding:12px 16px;border-radius:10px}
    .btn-primary{background:#00896c;color:white;border:0;border-radius:8px;padding:12px 18px;cursor:pointer;font:inherit;font-weight:600;white-space:nowrap}
    .btn-secondary{background:white;color:#17483e;border:1px solid #bdd4ca;border-radius:8px;padding:10px 16px;cursor:pointer;font:inherit}
    button:disabled{opacity:.6;cursor:not-allowed}

    .card-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}
    .card-head h2{margin:0}
    .table-wrap{overflow-x:auto}
    table{width:100%;border-collapse:collapse;min-width:760px}
    th,td{padding:12px 14px;text-align:left;border-bottom:1px solid #e3efe9;font-size:14px}
    th{background:#f2f8f5;color:#17483e;font-weight:700;white-space:nowrap}
    tbody tr:hover{background:#f8fcfa}
    .empty{text-align:center;color:#648276;padding:28px}
    .badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600}
    .badge.role{background:#e8f1ff;color:#2a5aa8}
    .badge.active{background:#e0f5ec;color:#0b6b54}
    .badge.inactive{background:#fbe9e9;color:#ac3333}

    .backdrop{position:fixed;inset:0;background:rgba(10,35,29,.55);display:flex;align-items:center;justify-content:center;padding:16px;z-index:1000}
    .modal{background:white;border-radius:20px;width:100%;max-width:560px;max-height:90vh;overflow-y:auto;padding:26px;box-shadow:0 20px 50px rgba(0,0,0,.25)}
    .modal-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
    .modal-head h2{margin:0 0 6px}
    .modal-head p{margin:0 0 16px}
    .close{background:transparent;border:0;font-size:28px;line-height:1;cursor:pointer;color:#648276}
    form{display:grid;gap:16px}
    label{display:grid;gap:6px;font-weight:600}
    input,select{padding:10px;border:1px solid #bdd4ca;border-radius:8px;font:inherit}
    .actions{display:flex;justify-content:flex-end;gap:10px;margin-top:4px}
    .error{color:#ac3333}
    small.error{font-weight:400}
  `]
})
export class AdminAccountsComponent implements OnInit {
  private coordinatorRequestVersion = 0;
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly groupService = inject(GroupService);
  private readonly accountsUrl = `${environment.apiUrl}/admin-hierarchy/accounts`;

  readonly isSuper = (localStorage.getItem('Role') || '').toUpperCase() === 'ADM';
  readonly groups = signal<Group[]>([]); readonly subgroups = signal<SubGroup[]>([]);
  readonly coordinators = signal<CoordinatorOption[]>([]);
  readonly loadingCoordinators = signal(false); readonly coordinatorError = signal('');
  readonly admins = signal<AdminAccount[]>([]);
  readonly loading = signal(false); readonly listError = signal('');
  readonly saving = signal(false); readonly message = signal(''); readonly error = signal('');
  readonly showModal = signal(false);
  readonly form = this.fb.group({
    role: this.fb.nonNullable.control(this.isSuper ? 'GROUP_ADMIN' : 'SUBGROUP_ADMIN'),
    portalId: this.fb.control<number | null>(null, Validators.required),
    subgroupId: this.fb.control<number | null>(null),
    coordinatorOfficerId: this.fb.control<number | null>(null, Validators.required),
    userId: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(3), Validators.maxLength(20)])
  });

  ngOnInit(): void {
    this.loadAdmins();
    this.groupService.getGroupManagement().subscribe({
      next: r => { this.groups.set((r.data?.groups || []).filter(g => g.is_active === 'Y')); this.subgroups.set((r.data?.sub_groups || []).filter(s => s.is_active === 'Y')); },
      error: () => this.listError.set('Unable to load your groups.')
    });
  }

  loadAdmins(): void {
    this.loading.set(true);
    this.listError.set('');
    this.http.get<AdminAccount[]>(this.accountsUrl).subscribe({
      next: list => { this.admins.set(list || []); this.loading.set(false); },
      error: e => {
        this.loading.set(false);
        this.listError.set(e?.error?.message || 'Unable to load administrators.');
      }
    });
  }

  roleLabel(role: string): string {
    switch ((role || '').toUpperCase()) {
      case 'SUPER_ADMIN': return 'Super admin';
      case 'GROUP_ADMIN': return 'Group admin';
      case 'SUBGROUP_ADMIN': return 'Subgroup admin';
      default: return role || '—';
    }
  }

  openModal(): void {
    this.coordinatorRequestVersion++;
    this.loadingCoordinators.set(false);
    this.form.reset({
      role: this.isSuper ? 'GROUP_ADMIN' : 'SUBGROUP_ADMIN',
      portalId: null,
      subgroupId: null,
      coordinatorOfficerId: null,
      userId: ''
    });
    this.coordinators.set([]);
    this.coordinatorError.set('');
    this.error.set('');
    this.message.set('');
    this.showModal.set(true);
  }

  @HostListener('document:keydown.escape')
  closeModal(): void {
    if (this.saving()) return;
    this.showModal.set(false);
  }

  onPortalChange(): void {
    const requestVersion = ++this.coordinatorRequestVersion;
    const portalId = this.form.controls.portalId.value;
    this.form.controls.subgroupId.setValue(null);
    this.form.controls.coordinatorOfficerId.setValue(null);
    this.coordinators.set([]);
    this.coordinatorError.set('');
    if (!portalId) {
      this.loadingCoordinators.set(false);
      return;
    }

    this.loadingCoordinators.set(true);
    this.http.get<CoordinatorOption[]>(`${environment.apiUrl}/Officers/coordinators`, {
      params: { portalId: String(portalId) }
    }).subscribe({
      next: rows => {
        if (requestVersion !== this.coordinatorRequestVersion) return;
        this.coordinators.set(rows || []);
        if (!rows?.length) this.coordinatorError.set('No coordinators are assigned to this group.');
        this.loadingCoordinators.set(false);
      },
      error: e => {
        if (requestVersion !== this.coordinatorRequestVersion) return;
        this.coordinatorError.set(e?.error?.message || 'Unable to load coordinators for this group.');
        this.loadingCoordinators.set(false);
      }
    });
  }

  submit(): void {
    const value = this.form.getRawValue();
    if (this.form.invalid || !value.userId.trim() || !value.coordinatorOfficerId || (value.role === 'SUBGROUP_ADMIN' && !value.subgroupId)) {
      this.error.set('Complete all required fields.'); return;
    }
    this.saving.set(true); this.error.set(''); this.message.set('');
    this.http.post(this.accountsUrl, { ...value, subgroupId: value.role === 'GROUP_ADMIN' ? null : value.subgroupId }).subscribe({
      next: () => {
        this.saving.set(false);
        this.showModal.set(false);
        this.message.set('Administrator created.');
        this.loadAdmins();
      },
      error: e => { this.saving.set(false); this.error.set(e?.error?.message || 'Unable to create administrator.'); }
    });
  }
}
