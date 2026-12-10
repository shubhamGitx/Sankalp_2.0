import { Component, LOCALE_ID, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { EmployeeListComponent } from '../employee-list/employee-list';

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
  designationId: number | null;
  userCategoryName: string | null;
  userLevel: string | null;
  userLevelName: string | null;
}
type MemberSortKey = 'employeeCode' | 'officerName' | 'userCategoryName' | 'designation' | 'mobileNo' | 'emailAddress' | 'userLevelName' | 'placeOfPosting' | 'assignedAt';
interface DesignationOption { designationId: number; designationName: string | null; }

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
            <h2>Employees in this scope ({{ filteredMembers().length }}{{ searchTerm().trim() || selectedDesignation() ? ' of ' + data.members.length : '' }})</h2>
            <div class="member-filters">
              <input class="member-search" type="search" aria-label="Search employees" placeholder="Search employees" [value]="searchTerm()" (input)="searchTerm.set($any($event.target).value)">
              <select aria-label="Filter by designation" [value]="selectedDesignation()" (change)="selectedDesignation.set($any($event.target).value)" [disabled]="designationsLoading() || !!designationError()">
                <option value="">{{ designationsLoading() ? 'Loading designations...' : 'All designations' }}</option>
                @for (designation of designations(); track designation.designationId) {
                  <option [value]="designation.designationId">{{ designation.designationName }}</option>
                }
              </select>
            </div>
          </div>
          @if (designationError()) { <p class="error-banner" role="alert">{{ designationError() }} <button type="button" (click)="loadDesignations()">Retry</button></p> }
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  @for (column of columns; track column.key) {
                    <th scope="col" [attr.aria-sort]="sortKey() === column.key ? (sortDirection() === 'asc' ? 'ascending' : 'descending') : 'none'">
                      <button type="button" class="sort-button" (click)="sortBy(column.key)">
                        {{ column.label }} <span aria-hidden="true">{{ sortKey() === column.key ? (sortDirection() === 'asc' ? '▲' : '▼') : '↕' }}</span>
                      </button>
                    </th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (member of sortedMembers(); track member.assignmentId) {
                  <tr>
                    <td>{{ member.employeeCode || '—' }}</td><td>{{ member.officerName }}</td>
                    <td>{{ member.userCategoryName || '—' }}</td><td>{{ member.designation || '—' }}</td>
                    <td>{{ member.mobileNo || '—' }}</td><td>{{ member.emailAddress || '—' }}</td>
                    <td>{{ member.userLevelName || member.userLevel || '—' }}</td>
                    <td>{{ member.placeOfPosting || '—' }}</td>
                    <td>{{ member.assignedAt ? (member.assignedAt | date:'dd MMM yyyy, hh:mm a') : '—' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="9" class="empty">{{ loading() ? 'Loading employees...' : (searchTerm().trim() || selectedDesignation() ? 'No employees match the selected filters.' : 'No employees found in this scope.') }}</td></tr>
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
    .member-filters{display:flex;align-items:center;justify-content:flex-end;gap:12px;min-width:0;flex:0 1 520px}.member-filters .member-search{flex:1 1 220px;min-width:0;width:auto}.member-filters select{flex:0 1 200px;min-width:0;color:#17483e}.sort-button{border:0;background:transparent;padding:0;color:inherit;font:inherit;font-weight:600;cursor:pointer;white-space:nowrap}.sort-button span{margin-left:3px}.sort-button:focus-visible{outline:2px solid #00896c;outline-offset:3px}
    @media(max-width:700px){.page-header,.card-head{align-items:flex-start;flex-direction:column}.member-filters{width:100%;flex:0 1 auto;flex-wrap:wrap}.member-filters .member-search{flex:1 1 180px}.member-filters select{flex:1 1 160px}}
  `]
})
export class AddMemberComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly locale = inject(LOCALE_ID);
  private readonly url = `${environment.apiUrl}/admin-hierarchy/members`;

  readonly page = signal<MemberPageData | null>(null);
  readonly searchTerm = signal('');
  readonly selectedDesignation = signal('');
  readonly designations = signal<DesignationOption[]>([]);
  readonly designationsLoading = signal(false);
  readonly designationError = signal('');
  readonly columns: { key: MemberSortKey; label: string }[] = [
    { key: 'employeeCode', label: 'Employee code' }, { key: 'officerName', label: 'Name' },
    { key: 'userCategoryName', label: 'Employee category' }, { key: 'designation', label: 'Designation' },
    { key: 'mobileNo', label: 'Mobile number' }, { key: 'emailAddress', label: 'Email' },
    { key: 'userLevelName', label: 'Employee posting level' },
    { key: 'placeOfPosting', label: 'Place of posting' }, { key: 'assignedAt', label: 'Created date' }
  ];
  readonly sortKey = signal<MemberSortKey | null>(null);
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
  readonly filteredMembers = computed(() => {
    const members = this.page()?.members ?? [];
    const query = this.searchTerm().trim().toLowerCase();
    const designation = this.selectedDesignation();
    return members.filter(member => {
      if (designation && String(member.designationId ?? '') !== designation) return false;
      if (!query) return true;
      const date = member.assignedAt && !Number.isNaN(Date.parse(member.assignedAt))
        ? formatDate(member.assignedAt, 'dd MMM yyyy, hh:mm a', this.locale) : '';
      return [member.employeeCode, member.officerName, member.userCategoryName, member.designation,
        member.mobileNo, member.emailAddress, member.userLevelName || member.userLevel,
        member.placeOfPosting, date, member.assignedAt]
        .some(value => value?.toLowerCase().includes(query));
    });
  });
  readonly sortedMembers = computed(() => {
    const key = this.sortKey();
    const rows = this.filteredMembers();
    if (!key) return rows;
    const direction = this.sortDirection() === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const left = (key === 'userLevelName' ? a.userLevelName || a.userLevel : a[key])?.trim() || '';
      const right = (key === 'userLevelName' ? b.userLevelName || b.userLevel : b[key])?.trim() || '';
      if (!left || !right) return left ? -1 : right ? 1 : 0;
      return direction * left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' });
    });
  });
  readonly selectedOfficerId = signal<number | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly message = signal('');

  ngOnInit(): void { this.load(); this.loadDesignations(); }

  sortBy(key: MemberSortKey): void {
    if (this.sortKey() === key) this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    else { this.sortKey.set(key); this.sortDirection.set('asc'); }
  }

  loadDesignations(): void {
    this.designationsLoading.set(true);
    this.designationError.set('');
    this.http.get<DesignationOption[]>(`${environment.apiUrl}/Designation`).subscribe({
      next: rows => {
        this.designations.set((rows || []).filter(row => row.designationId != null && !!row.designationName?.trim())
          .sort((a, b) => a.designationName!.localeCompare(b.designationName!, undefined, { sensitivity: 'base' })));
        this.designationsLoading.set(false);
      },
      error: () => { this.designations.set([]); this.designationsLoading.set(false); this.designationError.set('Unable to load designation filter.'); }
    });
  }

  load(): void {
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
