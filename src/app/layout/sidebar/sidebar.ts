import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { getRoleDisplayName } from '../../utils/role-display';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class Sidebar {
  @Input() collapsed = false;
  @Output() toggle = new EventEmitter<void>();
  private readonly storedRole = (localStorage.getItem('Role') || '').trim().toUpperCase();
  private readonly userId = (localStorage.getItem('UserId') || '').trim().toUpperCase();
  readonly isApprover = ['APR', 'APPROVER'].includes(this.storedRole) ||
    (['GADM', 'SADM'].includes(this.storedRole) && this.userId.endsWith('_APR'));
  readonly isChecker = ['CKR', 'CHECKER'].includes(this.storedRole);
  readonly isScopeApprover = this.isApprover && this.userId.endsWith('_APR');
  readonly roleDisplayName = this.isApprover ? 'Approver' : getRoleDisplayName(localStorage.getItem('Role'));
  readonly loggedInUserName = localStorage.getItem('UserName')?.trim() || this.roleDisplayName;
  readonly isAdmin = this.storedRole === 'ADM';
  readonly scopedAdmin = ['GADM', 'SADM'].includes(this.storedRole) || this.isScopeApprover;
  readonly canManageAdmins = this.isAdmin || this.scopedAdmin;
  readonly canViewDraftMessages = ['ADM', 'GADM', 'SADM', 'MKR', 'MAKER', 'CKR', 'CHECKER', 'APR', 'APPROVER']
    .includes(this.storedRole);

  private router = inject(Router);

  onToggle(): void {
    this.toggle.emit();
  }

  isActive(path: string): boolean {
    return this.router.url === path || this.router.url.startsWith(path + '/') || this.router.url.startsWith(path + '?');
  }

  openCampaigns() {
    this.router.navigate(['/campaigns']);
  }

  openCampaignForm() {
    this.router.navigate(['/campaigns/create']);
  }

  openDashboard() {
    this.router.navigate(['/dashboard']);
  }

  openGroupManagement() {
    this.router.navigate(['/groups-subgroups']);
  }

  openOfficers() {
    this.router.navigate(['/officers']);
  }

  openEmployeeList() {
    this.router.navigate(['/employee-list']);
  }

  openAdminAccounts() { this.router.navigate(['/admin-accounts']); }

  openAddMember() { this.router.navigate(['/add-member']); }

  openBroadcast() {
    this.router.navigate(['/broadcast']);
  }

  openDraftMessages() {
    this.router.navigate(['/draft-messages']);
  }

  openSendBroadcast() {
    this.router.navigate(['/send-broadcast']);
  }

  openInterestMessage() {
    this.router.navigate(['/interest-message']);
  }

  openBlock() {
    this.router.navigate(['/block']);
  }

  openGallery() {
    this.router.navigate(['/gallery-admin']);
  }

  openLogin() {
    localStorage.clear();
    this.router.navigate(['/login']);
  }
}
