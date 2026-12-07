import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface MemberOfficerOption {
  officerId: number;
  employeeCode: string;
  officerName: string;
  designation: string | null;
  districtCode: string | null;
  placeOfPosting: string | null;
  mobileNo: string | null;
  emailAddress: string | null;
}

interface ScopeMember extends MemberOfficerOption {
  assignmentId: number;
  assignedAt: string | null;
}

interface MemberPageData {
  role: string;
  portalName: string;
  subgroupName: string | null;
  members: ScopeMember[];
  officers: MemberOfficerOption[];
}

@Component({
  selector: 'app-add-member',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <small>ADMINISTRATION</small>
          <h1>Add Member</h1>
          <p>Assign a NIC officer to your administrator scope.</p>
        </div>
        <button type="button" class="btn-secondary" (click)="load()" [disabled]="loading()">
          {{ loading() ? 'Loading...' : 'Refresh' }}
        </button>
      </header>

      @if (message()) { <p class="success" role="status">{{ message() }}</p> }
      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

      @if (page(); as data) {
        <article class="card scope-card">
          <div><span class="scope-label">Group</span><strong>{{ data.portalName }}</strong></div>
          @if (data.subgroupName) {
            <div><span class="scope-label">Subgroup</span><strong>{{ data.subgroupName }}</strong></div>
          }
          <div><span class="scope-label">Administrator scope</span><span class="badge">{{ data.role === 'GROUP_ADMIN' ? 'Group admin' : 'Subgroup admin' }}</span></div>
        </article>

        <article class="card">
          <h2>Assign member</h2>
          <div class="assign-row">
            <label for="officer">NIC officer</label>
            <select id="officer" [value]="selectedOfficerId() ?? ''" (change)="selectOfficer($event)">
              <option value="">Select officer</option>
              @for (officer of data.officers; track officer.officerId) {
                <option [value]="officer.officerId">
                  {{ officer.officerName }}{{ officer.designation ? ' — ' + officer.designation : '' }}{{ officer.employeeCode ? ' (' + officer.employeeCode + ')' : '' }}
                </option>
              }
            </select>
            <button type="button" class="btn-primary" (click)="add()" [disabled]="saving() || !selectedOfficerId()">
              {{ saving() ? 'Adding...' : 'Add member' }}
            </button>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h2>Members in this scope ({{ data.members.length }})</h2>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th><th>Employee code</th><th>Name</th><th>Designation</th>
                  <th>District</th><th>Mobile</th><th>Place of posting</th><th>Email</th><th>Added</th>
                </tr>
              </thead>
              <tbody>
                @for (member of data.members; track member.assignmentId; let i = $index) {
                  <tr>
                    <td>{{ i + 1 }}</td><td>{{ member.employeeCode || '—' }}</td><td>{{ member.officerName }}</td>
                    <td>{{ member.designation || '—' }}</td><td>{{ member.districtCode || '—' }}</td>
                    <td>{{ member.mobileNo || '—' }}</td><td>{{ member.placeOfPosting || '—' }}</td>
                    <td>{{ member.emailAddress || '—' }}</td><td>{{ member.assignedAt | date:'dd MMM yyyy, hh:mm a' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="9" class="empty">{{ loading() ? 'Loading members...' : 'No members assigned to this scope yet.' }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </article>
      } @else if (loading()) {
        <article class="card empty">Loading scope members...</article>
      }
    </section>
  `,
  styles: [`
    .page{padding:24px;color:#17483e}.page-header,.card{background:#fff;border:1px solid #dcebe5;border-radius:18px;padding:24px;margin-bottom:18px}
    .page-header{display:flex;justify-content:space-between;align-items:center;gap:16px}small,.scope-label{color:#008b70}h1{margin:8px 0}p{color:#648276}.page-header p{margin-bottom:0}
    .card h2{margin:0 0 16px;font-size:19px}.scope-card{display:flex;flex-wrap:wrap;gap:36px}.scope-card div{display:grid;gap:5px}.badge{background:#e8f1ff;color:#2a5aa8;border-radius:999px;padding:5px 11px;font-size:12px;width:max-content}
    .assign-row{display:grid;grid-template-columns:150px minmax(260px,1fr) auto;align-items:center;gap:12px}.assign-row label{font-weight:600}.assign-row select{min-width:0}
    select{padding:11px;border:1px solid #bdd4ca;border-radius:8px;font:inherit;background:#fff}.btn-primary,.btn-secondary{border:0;border-radius:8px;padding:11px 17px;font:inherit;font-weight:600;cursor:pointer;white-space:nowrap}.btn-primary{background:#00896c;color:#fff}.btn-secondary{background:#fff;border:1px solid #bdd4ca;color:#17483e}button:disabled{opacity:.6;cursor:not-allowed}
    .success,.error-banner{padding:12px 16px;border-radius:9px;margin-bottom:16px}.success{background:#e6f6f0;color:#0b6b54}.error-banner{background:#fff0ef;color:#ac3333}
    .card-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.card-head h2{margin:0}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;min-width:1000px}th,td{padding:11px 12px;text-align:left;border-bottom:1px solid #e3efe9;font-size:13px}th{background:#f2f8f5;white-space:nowrap}.empty{text-align:center;color:#648276;padding:25px}
    @media(max-width:700px){.assign-row{grid-template-columns:1fr}.page-header{align-items:flex-start}}
  `]
})
export class AddMemberComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/admin-hierarchy/members`;

  readonly page = signal<MemberPageData | null>(null);
  readonly selectedOfficerId = signal<number | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly message = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {debugger
    this.loading.set(true);
    this.error.set('');
    this.http.get<MemberPageData>(this.url).subscribe({
      next: data => { this.page.set(data); this.loading.set(false); },
      error: e => {
        this.error.set(e?.error?.message || 'Unable to load members for your scope.');
        this.loading.set(false);
      }
    });
  }

  selectOfficer(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    this.selectedOfficerId.set(id || null);
  }

  add(): void {
    const officerId = this.selectedOfficerId();
    if (!officerId) return;
    this.saving.set(true);
    this.error.set('');
    this.message.set('');
    this.http.post(this.url, { officerId }).subscribe({
      next: () => {
        this.saving.set(false);
        this.selectedOfficerId.set(null);
        this.message.set('Member added to this scope.');
        this.load();
      },
      error: e => {
        this.saving.set(false);
        this.error.set(e?.error?.message || 'Unable to add member.');
      }
    });
  }
}
