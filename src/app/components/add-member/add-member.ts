import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { EmployeeListComponent } from '../employee-list/employee-list';
import { PortalService } from '../../services/portal';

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
  userTypeIds: number[];
}
interface ProjectOption { id: string; name: string; }

interface MemberPageData {
  role: string;
  portalId: number;
  portalName: string;
  subgroupName: string | null;
  members: ScopeMember[];
  officers: MemberOfficerOption[];
}

@Component({
  selector: 'app-add-member',
  standalone: true,
  imports: [CommonModule, EmployeeListComponent],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <small>ADMINISTRATION</small>
          <h1>Employee List</h1>
          <p>Manage employees in your administrator scope.</p>
        </div>
        @if (page(); as data) {
          <div class="scope-details">
            <div><span class="scope-label">Group</span><strong>{{ data.portalName }}</strong></div>
            @if (data.subgroupName) {
              <div><span class="scope-label">Subgroup</span><strong>{{ data.subgroupName }}</strong></div>
            }
            <div><span class="scope-label">Administrator scope</span><span class="badge">{{ data.role === 'GROUP_ADMIN' ? 'Group admin' : 'Subgroup admin' }}</span></div>
          </div>
        }
        <div class="header-actions">
          @if (page(); as data) {
            <app-employee-list [createOnly]="true" [scopePortalId]="data.portalId" [scopePortalName]="data.portalName" (employeeCreated)="load()" />
          }
          <button type="button" class="btn-secondary" (click)="load()" [disabled]="loading()">
            {{ loading() ? 'Loading...' : 'Refresh' }}
          </button>
        </div>
      </header>

      @if (message()) { <p class="success" role="status">{{ message() }}</p> }
      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

      @if (page(); as data) {
        <article class="card">
          <div class="card-head">
            <h2>Members in this scope ({{ filteredMembers().length }}{{ searchTerm().trim() || selectedProject() ? ' of ' + data.members.length : '' }})</h2>
            <div class="member-filters">
              <input class="member-search" type="search" aria-label="Search members" placeholder="Search name, code, designation, mobile or email" [value]="searchTerm()" (input)="searchTerm.set($any($event.target).value)">
              <select aria-label="Filter by project" [value]="selectedProject()" (change)="selectedProject.set($any($event.target).value)" [disabled]="projectsLoading() || !!projectError()">
                <option value="">{{ projectsLoading() ? 'Loading projects...' : 'All projects' }}</option>
                @for (project of projects(); track project.id) { <option [value]="project.id">{{ project.name }}</option> }
              </select>
            </div>
          </div>
          @if (projectError()) { <p class="error-banner" role="alert">{{ projectError() }}</p> }
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th><th>Employee code</th><th>Name</th><th>Designation</th>
                  <th>District</th><th>Mobile</th><th>Place of posting</th><th>Email</th><th>Added</th>
                </tr>
              </thead>
              <tbody>
                @for (member of filteredMembers(); track member.assignmentId; let i = $index) {
                  <tr>
                    <td>{{ i + 1 }}</td><td>{{ member.employeeCode || '—' }}</td><td>{{ member.officerName }}</td>
                    <td>{{ member.designation || '—' }}</td><td>{{ member.districtCode || '—' }}</td>
                    <td>{{ member.mobileNo || '—' }}</td><td>{{ member.placeOfPosting || '—' }}</td>
                    <td>{{ member.emailAddress || '—' }}</td><td>{{ member.assignedAt | date:'dd MMM yyyy, hh:mm a' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="9" class="empty">{{ loading() ? 'Loading members...' : (searchTerm().trim() || selectedProject() ? 'No members match the selected filters.' : 'No members assigned to this scope yet.') }}</td></tr>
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
    .page-header{display:flex;justify-content:space-between;align-items:center;gap:24px;flex-wrap:wrap}.header-actions{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap}small,.scope-label{color:#008b70}h1{margin:8px 0}p{color:#648276}.page-header p{margin-bottom:0}
    .card h2{margin:0 0 16px;font-size:19px}.scope-details{display:flex;flex-wrap:wrap;gap:16px 36px}.scope-details div{display:grid;gap:5px}.badge{background:#e8f1ff;color:#2a5aa8;border-radius:999px;padding:5px 11px;font-size:12px;width:max-content}
    select{padding:11px;border:1px solid #bdd4ca;border-radius:8px;font:inherit;background:#fff}.btn-primary,.btn-secondary{border:0;border-radius:8px;padding:11px 17px;font:inherit;font-weight:600;cursor:pointer;white-space:nowrap}.btn-primary{background:#00896c;color:#fff}.btn-secondary{background:#fff;border:1px solid #bdd4ca;color:#17483e}button:disabled{opacity:.6;cursor:not-allowed}
    .success,.error-banner{padding:12px 16px;border-radius:9px;margin-bottom:16px}.success{background:#e6f6f0;color:#0b6b54}.error-banner{background:#fff0ef;color:#ac3333}
    .card-head{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:10px}.card-head h2{margin:0}.member-search{width:min(100%,360px);box-sizing:border-box;padding:10px 12px;border:1px solid #bdd4ca;border-radius:8px;font:inherit;color:#17483e}.member-search:focus{outline:2px solid rgba(0,137,108,.16);border-color:#00896c}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;min-width:1000px}th,td{padding:11px 12px;text-align:left;border-bottom:1px solid #e3efe9;font-size:13px}th{background:#f2f8f5;white-space:nowrap}.empty{text-align:center;color:#648276;padding:25px}
    .member-filters{display:flex;gap:10px;align-items:center;justify-content:flex-end;min-width:0;flex:0 1 540px}.member-filters .member-search{flex:1 1 280px;min-width:0;width:auto}.member-filters select{flex:0 0 160px;min-width:0;color:#17483e}
    @media(max-width:700px){.page-header,.card-head{align-items:flex-start;flex-direction:column}.member-filters{width:100%;flex:0 1 auto}.member-filters select{flex-basis:130px}}
  `]
})
export class AddMemberComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly portalService = inject(PortalService);
  private readonly url = `${environment.apiUrl}/admin-hierarchy/members`;

  readonly page = signal<MemberPageData | null>(null);
  readonly searchTerm = signal('');
  readonly selectedProject = signal('');
  readonly projects = signal<ProjectOption[]>([]);
  readonly projectsLoading = signal(false);
  readonly projectError = signal('');
  readonly filteredMembers = computed(() => {
    const members = this.page()?.members ?? [];
    const query = this.searchTerm().trim().toLowerCase();
    const project = this.selectedProject();
    return members.filter(member =>
      (!project || (member.userTypeIds ?? []).some(id => String(id) === project)) &&
      (!query || [member.employeeCode, member.officerName, member.designation, member.mobileNo, member.emailAddress]
        .some(value => value?.toLowerCase().includes(query))));
  });
  readonly selectedOfficerId = signal<number | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly message = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.http.get<MemberPageData>(this.url).subscribe({
      next: data => {
        const previousPortalId = this.page()?.portalId;
        this.page.set(data);
        this.loading.set(false);
        if (previousPortalId !== data.portalId || this.projectError()) this.loadProjects(data.portalId);
      },
      error: e => {
        this.error.set(e?.error?.message || 'Unable to load members for your scope.');
        this.loading.set(false);
      }
    });
  }

  loadProjects(portalId: number): void {
    this.projectsLoading.set(true);
    this.projectError.set('');
    this.portalService.getUserType(portalId).subscribe({
      next: response => {
        const rows = Array.isArray(response?.data) ? response.data : [];
        this.projects.set(rows.map((row: any) => ({ id: String(row.User_Type_ID ?? ''), name: String(row.User_Type_Name ?? '').trim() }))
          .filter((project: ProjectOption) => project.id && project.name)
          .sort((a: ProjectOption, b: ProjectOption) => a.name.localeCompare(b.name)));
        if (!this.projects().some(project => project.id === this.selectedProject())) this.selectedProject.set('');
        this.projectsLoading.set(false);
      },
      error: () => { this.projects.set([]); this.selectedProject.set(''); this.projectsLoading.set(false); this.projectError.set('Unable to load projects. Refresh to try again.'); }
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
