import { Component, OnInit, inject, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { MessageService, BroadcastListFilter } from '../../services/message.service';
import { CampaignService } from '../../services/campaign.service';
import { SelectDropdownComponent, DropdownOption } from '../select-dropdown/select-dropdown';
import {
  InsertBroadcastMessageRequest,
  BroadcastMessageData
} from '../../models/broadcast-message';
import {
  CampaignAuditLog,
  CampaignDeliveryReport,
  EstimateRecipientsResponse,
  CampaignLocation
} from '../../models/campaign';

type AttachmentType = 'photo' | 'video' | 'document' | 'audio';

interface AttachmentRule {
  maxBytes: number;
  extensions: string[];
  description: string;
}

@Component({
  selector: 'app-broadcast',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, DatePipe, SelectDropdownComponent],
  templateUrl: './broadcast.html',
  styleUrl: './broadcast.css'
})
export class BroadcastComponent implements OnInit {
  private messageService = inject(MessageService);
  private campaignService = inject(CampaignService);
  private cdr = inject(ChangeDetectorRef);

  // User Role & Permissions
  currentUserId: string = '';
  currentUserRole: string = '';
  isMaker: boolean = false;
  isChecker: boolean = false;
  isApprover: boolean = false;
  canCreateBroadcast: boolean = true;

  // Loading & Feedback
  loading: boolean = false;
  listLoading: boolean = false;
  successMessage: string = '';
  errorMessage: string = '';
  createdId: number | null = null;

  // Filter Toolbar States
  searchTerm: string = '';
  statusFilter: string = '';
  selectedPortalId: number | null = null;
  selectedUserTypeId: number | null = null;
  activeFilter: string = '';
  fromDate: string = '';
  toDate: string = '';

  // Datasets for Dropdowns
  broadcastList: BroadcastMessageData[] = [];
  portals: any[] = [];
  userTypes: any[] = [];
  districts: any[] = [];
  blocks: any[] = [];
  messageTypeOptions: DropdownOption[] = [];
  messageTypesLoading = false;
  messageTypesError = '';

  // Target Location Builder
  targetLocations: CampaignLocation[] = [];
  selectedDistrictCode: number | null = null;
  selectedBlockCode: number | null = null;

  // Audience Estimation State
  isEstimating: boolean = false;
  estimatedAudience: EstimateRecipientsResponse | null = null;

  // Modals Dialog References
  @ViewChild('createNoticeDialog') createNoticeDialog!: ElementRef<HTMLDialogElement>;

  // Success Confirmation Popup
  showSuccessModal: boolean = false;
  modalTitle: string = 'Saved Successfully!';
  modalMessage: string = '';
  modalNoticeId: number | null = null;

  // Attachments Configuration & State
  attachmentEnabled: Record<AttachmentType, boolean> = {
    photo: false,
    video: false,
    document: false,
    audio: false
  };
  attachmentFiles: Record<AttachmentType, File | null> = {
    photo: null,
    video: null,
    document: null,
    audio: null
  };
  secondPhotoFile: File | null = null;
  attachmentErrors: Record<AttachmentType, string> = {
    photo: '',
    video: '',
    document: '',
    audio: ''
  };
  private readonly attachmentRules: Record<AttachmentType, AttachmentRule> = {
    photo: {
      maxBytes: 5 * 1024 * 1024,
      extensions: ['jpg', 'jpeg', 'png'],
      description: 'JPG, JPEG or PNG · Max 5 MB'
    },
    video: {
      maxBytes: 25 * 1024 * 1024,
      extensions: ['mp4', 'webm', 'mov'],
      description: 'MP4, WEBM or MOV · Max 25 MB'
    },
    document: {
      maxBytes: 5 * 1024 * 1024,
      extensions: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv'],
      description: 'PDF, Office, TXT or CSV · Max 5 MB'
    },
    audio: {
      maxBytes: 5 * 1024 * 1024,
      extensions: ['mp3', 'wav', 'm4a', 'aac', 'ogg'],
      description: 'MP3, WAV, M4A, AAC or OGG · Max 5 MB'
    }
  };

  // Upgraded Reactive Form for Broadcast Notice
  broadcastForm = new FormGroup({
    message_head: new FormControl('', [Validators.required, Validators.minLength(3), Validators.maxLength(255)]),
    message_body: new FormControl('', [Validators.required, Validators.minLength(10)]),
    mesg_type_id: new FormControl('', [Validators.required]),
    validity_in_minutes: new FormControl<number>(1440),
    target_scope: new FormControl<string>('ALL'),
    portal_id: new FormControl<number | null>(null),
    user_type_id: new FormControl<number | null>(null),
    start_date: new FormControl(''),
    end_date: new FormControl(''),
    scheduled_send_time: new FormControl(''),
    recipient_ids: new FormControl('')
  });

  // Action / Governance Modal States
  // Verification Modal (Checker)
  showVerifyModal: boolean = false;
  activeNoticeForAction: BroadcastMessageData | null = null;
  verifyDecision: 'Y' | 'N' = 'Y';
  verifyRemarks: string = '';
  verifyRejectionReason: string = '';
  isSubmittingAction: boolean = false;

  // Approval Modal (Approver)
  showApproveModal: boolean = false;
  approveDecision: 'Y' | 'N' = 'Y';
  approveRemarks: string = '';
  approveRejectionReason: string = '';

  // Cancel Modal
  showCancelModal: boolean = false;
  cancelReason: string = '';

  // Delivery Report Modal
  showReportModal: boolean = false;
  selectedReport: CampaignDeliveryReport | null = null;
  isLoadingReport: boolean = false;
  reportStatusFilter: string = 'ALL';
  reportSearchTerm: string = '';

  // Audit History Modal
  showAuditModal: boolean = false;
  auditHistory: CampaignAuditLog[] = [];
  isLoadingAudit: boolean = false;

  // Delete State
  showDeleteModal: boolean = false;
  noticeToDelete: BroadcastMessageData | null = null;
  deletingId: number | null = null;

  workflowLabel = '';
  ngOnInit(): void {
    this.campaignService.getWorkflowContext().subscribe({ next: r => {
      const scope = r.data?.[0];
      this.workflowLabel = scope ? 'Workflow: ' + scope.role + ' • Admin: ' + scope.owner : 'No active workflow assignment. Ask your administrator to assign your account.';
      this.cdr.detectChanges();
    }, error: () => { this.workflowLabel = 'Unable to load workflow assignment.'; this.cdr.detectChanges(); } });
    this.currentUserId = this.campaignService.getCurrentUserId();
    this.currentUserRole = (this.campaignService.getCurrentUserRole() || '').trim().toUpperCase();

    this.isMaker = ['MKR', 'MAKER', 'GADM', 'SADM', 'ADM'].includes(this.currentUserRole);
    this.isChecker = this.currentUserRole === 'CKR' || this.currentUserRole === 'CHECKER';
    this.isApprover = this.currentUserRole === 'APR' || this.currentUserRole === 'APPROVER';
    this.canCreateBroadcast = !this.isChecker && !this.isApprover;

    // Role-tailored default status filter
    if (this.isChecker) {
      this.statusFilter = 'SUBMITTED_FOR_VERIFICATION';
    } else if (this.isApprover) {
      this.statusFilter = 'PENDING_APPROVAL';
    }

    this.loadPortals();
    this.loadDistricts();
    this.loadBroadcastMessages();

    if (this.canCreateBroadcast) {
      this.loadMessageTypes();
    }
  }

  // ==========================================
  // DATA LOADING & FILTERING
  // ==========================================
  loadBroadcastMessages(): void {
    this.listLoading = true;
    const filter: BroadcastListFilter = {
      status: this.statusFilter || undefined,
      portal_id: this.selectedPortalId != null ? this.selectedPortalId : undefined,
      user_type_id: this.selectedUserTypeId != null ? this.selectedUserTypeId : undefined,
      search_term: this.searchTerm ? this.searchTerm.trim() : undefined,
      from_date: this.fromDate || undefined,
      to_date: this.toDate || undefined,
      is_active: this.activeFilter || undefined
    };

    this.messageService.getBroadcastMessages(filter).subscribe({
      next: (res) => {
        this.listLoading = false;
        if (res && res.status && Array.isArray(res.data)) {
          this.broadcastList = res.data;
        } else {
          this.broadcastList = [];
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.listLoading = false;
        console.error('Failed to load broadcast messages:', err);
        this.cdr.detectChanges();
      }
    });
  }

  onFilterChange(): void {
    this.loadBroadcastMessages();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.statusFilter = this.isChecker ? 'SUBMITTED_FOR_VERIFICATION' : (this.isApprover ? 'PENDING_APPROVAL' : '');
    this.selectedPortalId = null;
    this.selectedUserTypeId = null;
    this.activeFilter = '';
    this.fromDate = '';
    this.toDate = '';
    this.loadBroadcastMessages();
  }

  loadPortals(): void {
    this.campaignService.getPortals().subscribe({
      next: (res) => {
        const list = res?.data || (Array.isArray(res) ? res : []);
        this.portals = list.map((p: any) => ({
          portal_id: Number(p.portal_id ?? p.PortalId ?? 0),
          portal_name: p.portal_name ?? p.PortalName ?? `Portal ${p.portal_id ?? p.PortalId}`
        })).filter((p: any) => p.portal_id > 0);
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Failed to load portals:', err)
    });
  }

  onPortalChange(portalId: number | null): void {
    this.userTypes = [];
    if (!portalId) return;

    this.campaignService.getUserTypes(portalId).subscribe({
      next: (res) => {
        const list = res?.data || (Array.isArray(res) ? res : []);
        this.userTypes = list.map((u: any) => ({
          user_type_id: Number(u.user_type_id ?? u.User_Type_ID ?? 0),
          user_type_name: u.user_type_name ?? u.User_Type_Name ?? `User Type ${u.user_type_id ?? u.User_Type_ID}`
        })).filter((u: any) => u.user_type_id > 0);
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Failed to load user types:', err)
    });
  }

  loadDistricts(): void {
    this.campaignService.getDistricts().subscribe({
      next: (res) => {
        const list = res?.data || (Array.isArray(res) ? res : []);
        this.districts = list.map((d: any) => ({
          dist_code: Number(d.dist_code ?? d.DistrictCode ?? 0),
          dist_name: d.dist_name ?? d.DistrictName ?? `District ${d.dist_code ?? d.DistrictCode}`
        })).filter((d: any) => d.dist_code > 0);
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Failed to load districts:', err)
    });
  }

  onDistrictChange(distCode: number | null): void {
    this.blocks = [];
    this.selectedBlockCode = null;
    if (!distCode) return;

    this.campaignService.getBlocks(String(distCode)).subscribe({
      next: (res) => {
        const list = res?.data || (Array.isArray(res) ? res : []);
        this.blocks = list.map((b: any) => ({
          block_code: Number(b.block_code ?? b.BlockCode ?? 0),
          block_name: b.block_name ?? b.BlockName ?? `Block ${b.block_code ?? b.BlockCode}`
        })).filter((b: any) => b.block_code > 0);
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Failed to load blocks:', err)
    });
  }

  addLocation(): void {
    if (!this.selectedDistrictCode) return;

    const district = this.districts.find(d => d.dist_code === this.selectedDistrictCode);
    const block = this.blocks.find(b => b.block_code === this.selectedBlockCode);

    const alreadyAdded = this.targetLocations.some(
      loc => loc.district_code === this.selectedDistrictCode && loc.block_code === (this.selectedBlockCode || null)
    );

    if (!alreadyAdded) {
      this.targetLocations.push({
        district_code: this.selectedDistrictCode,
        district_name: district?.dist_name,
        block_code: this.selectedBlockCode || undefined,
        block_name: block?.block_name
      });
    }

    this.selectedBlockCode = null;
  }

  removeLocation(index: number): void {
    this.targetLocations.splice(index, 1);
  }

  // ==========================================
  // AUDIENCE ESTIMATION
  // ==========================================
  estimateAudience(): void {
    this.isEstimating = true;
    const formVal = this.broadcastForm.value;

    const req = {
      target_scope: formVal.target_scope || 'ALL',
      portal_id: formVal.portal_id || null,
      user_type_id: formVal.user_type_id || null,
      is_all_district: formVal.target_scope === 'LOCATION' && this.targetLocations.length > 0 ? 'N' : 'Y',
      target_locations: this.targetLocations.map(l => ({
        district_code: l.district_code,
        block_code: l.block_code
      }))
    };

    this.campaignService.estimateRecipients(req).subscribe({
      next: (res) => {
        this.isEstimating = false;
        if (res && res.status) {
          this.estimatedAudience = res.data;
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isEstimating = false;
        console.error('Failed to estimate audience:', err);
        this.cdr.detectChanges();
      }
    });
  }

  // ==========================================
  // CREATE MODAL WORKFLOW
  // ==========================================
  openCreateModal(): void {
    if (!this.canCreateBroadcast) return;
    this.errorMessage = '';
    this.estimatedAudience = null;
    this.targetLocations = [];
    this.createNoticeDialog.nativeElement.showModal();
  }

  closeCreateModal(): void {
    if (!this.loading) {
      this.createNoticeDialog.nativeElement.close();
    }
  }

  onCreateModalCancel(event: Event): void {
    if (this.loading) {
      event.preventDefault();
    }
  }

  loadMessageTypes(): void {
    this.messageTypesLoading = true;
    this.messageTypesError = '';
    this.messageService.getMessageTypes().subscribe({
      next: (res: any) => {
        this.messageTypesLoading = false;
        if (res?.status && Array.isArray(res.data)) {
          this.messageTypeOptions = res.data.map((item: any) => {
            const code = String(item.mesg_type_id ?? item.MesgTypeID ?? '');
            const name = String(item.mesg_type_name ?? item.MesgTypeName ?? '').trim();
            const abbreviation = String(item.msg_abbr_code ?? item.MsgAbbrCode ?? '').trim();
            return {
              code,
              name: abbreviation ? `${name} - (${abbreviation})` : name
            };
          }).filter((item: DropdownOption) => item.code && item.name);
        } else {
          this.messageTypesError = 'No message types are available.';
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.messageTypesLoading = false;
        this.messageTypesError = 'Failed to load message types. Please try again.';
        console.error('Failed to load message types:', err);
        this.cdr.detectChanges();
      }
    });
  }

  toggleAttachment(type: AttachmentType, event: Event): void {
    const enabled = (event.target as HTMLInputElement).checked;
    this.attachmentEnabled[type] = enabled;

    if (!enabled) {
      this.attachmentFiles[type] = null;
      if (type === 'photo') this.secondPhotoFile = null;
      this.attachmentErrors[type] = '';
    }
  }

  onPhotoSelected(event: Event, slot: 1 | 2): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    if (!file) {
      if (slot === 1) this.attachmentFiles.photo = null;
      else this.secondPhotoFile = null;
      this.attachmentErrors.photo = '';
      return;
    }

    const validationError = this.validateAttachment(file, 'photo');
    if (validationError) {
      if (slot === 1) this.attachmentFiles.photo = null;
      else this.secondPhotoFile = null;
      input.value = '';
      this.attachmentErrors.photo = validationError;
      return;
    }

    if (slot === 1) this.attachmentFiles.photo = file;
    else this.secondPhotoFile = file;
    this.attachmentErrors.photo = '';
  }

  onAttachmentSelected(event: Event, type: AttachmentType): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.attachmentErrors[type] = '';

    if (!file) {
      this.attachmentFiles[type] = null;
      return;
    }

    const validationError = this.validateAttachment(file, type);
    if (validationError) {
      this.attachmentFiles[type] = null;
      input.value = '';
      this.attachmentErrors[type] = validationError;
      return;
    }

    this.attachmentFiles[type] = file;
  }

  private validateAttachment(file: File, type: AttachmentType): string {
    const rule = this.attachmentRules[type];
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!rule.extensions.includes(extension))
      return `Unsupported file type. ${rule.description}.`;
    if (file.size > rule.maxBytes)
      return `Selected file is too large. ${rule.description}.`;
    return '';
  }

  private resetAttachmentSelection(): void {
    (Object.keys(this.attachmentEnabled) as AttachmentType[]).forEach(type => {
      this.attachmentEnabled[type] = false;
      this.attachmentFiles[type] = null;
      this.attachmentErrors[type] = '';
    });
    this.secondPhotoFile = null;
  }

  // Publish Notice (Supports Draft and Direct Submission for Verification)
  submitBroadcast(submitForVerification: boolean = false): void {
    if (this.loading) return;

    if (this.broadcastForm.invalid) {
      this.broadcastForm.markAllAsTouched();
      return;
    }

    let missingAttachment = false;
    if (this.attachmentEnabled.photo && !this.attachmentFiles.photo && !this.secondPhotoFile) {
      this.attachmentErrors.photo = 'Select at least one photo before publishing.';
      missingAttachment = true;
    }

    (['video', 'document', 'audio'] as const).forEach(type => {
      if (this.attachmentEnabled[type] && !this.attachmentFiles[type]) {
        this.attachmentErrors[type] = 'Select a file before publishing.';
        missingAttachment = true;
      }
    });
    if (missingAttachment) return;

    this.loading = true;
    this.successMessage = '';
    this.errorMessage = '';
    this.createdId = null;

    const val = this.broadcastForm.value;
    const districtCodesStr = this.targetLocations.map(l => l.district_code).filter(d => !!d).join(',');

    const payload: InsertBroadcastMessageRequest = {
      message_head: val.message_head?.trim(),
      message_body: val.message_body?.trim() ?? '',
      mesg_type_id: Number(val.mesg_type_id),
      entryby: this.currentUserId || 'Admin',
      validity_in_minutes: Number(val.validity_in_minutes) || 1440,
      target_scope: val.target_scope || 'ALL',
      portal_id: val.portal_id ? Number(val.portal_id) : undefined,
      user_type_id: val.user_type_id ? Number(val.user_type_id) : undefined,
      is_all_district: val.target_scope === 'LOCATION' && this.targetLocations.length > 0 ? 'N' : 'Y',
      district_codes: districtCodesStr || undefined,
      start_date: val.start_date || undefined,
      end_date: val.end_date || undefined,
      scheduled_send_time: val.scheduled_send_time || undefined,
      submit_for_verification: submitForVerification
    };

    const files: Partial<Record<'photo1' | 'photo2' | 'video' | 'document' | 'audio', File>> = {};
    if (this.attachmentFiles.photo) files.photo1 = this.attachmentFiles.photo;
    if (this.secondPhotoFile) files.photo2 = this.secondPhotoFile;
    (['video', 'document', 'audio'] as const).forEach(type => {
      const file = this.attachmentFiles[type];
      if (file) files[type] = file;
    });

    this.messageService.insertBroadcastMessageWithAttachments(payload, files).subscribe({
      next: (res) => {
        this.loading = false;
        if (res && res.status) {
          this.createdId = res.bmsg_id ?? null;
          this.closeCreateModal();

          this.modalTitle = submitForVerification ? 'Submitted for Verification!' : 'Saved Successfully!';
          this.modalMessage = submitForVerification
            ? 'Broadcast Notice has been submitted to the Checker verification queue.'
            : 'Broadcast Notice has been saved as Draft.';
          this.modalNoticeId = this.createdId;
          this.showSuccessModal = true;

          this.successMessage = `Broadcast Notice #${this.createdId} created successfully.`;
          this.broadcastForm.reset({
            message_head: '',
            message_body: '',
            mesg_type_id: '',
            validity_in_minutes: 1440,
            target_scope: 'ALL'
          });
          this.resetAttachmentSelection();
          this.targetLocations = [];
          this.estimatedAudience = null;
          this.loadBroadcastMessages();
        } else {
          this.errorMessage = res?.message || 'Failed to save broadcast notice.';
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        console.error('Error inserting broadcast:', err);
        this.errorMessage = err?.error?.message || 'Server error occurred while inserting broadcast record.';
        this.cdr.detectChanges();
      }
    });
  }

  // ==========================================
  // ACTIVE / INACTIVE TOGGLE & VALIDITY
  // ==========================================
  toggleNoticeActive(notice: BroadcastMessageData): void {
    const newStatus: 'Y' | 'N' = notice.is_active === 'Y' ? 'N' : 'Y';
    this.messageService.toggleActiveStatus(notice.bmsg_id, newStatus).subscribe({
      next: (res) => {
        if (res && res.status) {
          notice.is_active = newStatus;
          this.successMessage = `Notice #${notice.bmsg_id} is now ${newStatus === 'Y' ? 'Active' : 'Inactive'}.`;
        } else {
          this.errorMessage = res?.message || 'Failed to toggle active status.';
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error toggling active status:', err);
        this.errorMessage = 'Failed to toggle active status.';
        this.cdr.detectChanges();
      }
    });
  }

  // ==========================================
  // MAKER / CHECKER / APPROVER GOVERNANCE
  // ==========================================
  submitForVerification(notice: BroadcastMessageData): void {
    if (!notice.campaign_id) {
      // Forward directly via broadcast message forward
      this.messageService.forwardDraftMessages([notice.bmsg_id]).subscribe({
        next: (res) => {
          if (res?.status) {
            this.successMessage = `Notice #${notice.bmsg_id} submitted for verification.`;
            this.loadBroadcastMessages();
          } else {
            this.errorMessage = res?.message || 'Failed to submit notice for verification.';
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Error submitting for verification:', err);
          this.errorMessage = 'Error submitting for verification.';
          this.cdr.detectChanges();
        }
      });
      return;
    }

    this.campaignService.updateCampaign(notice.campaign_id, {
      campaign_name: notice.message_head || `Broadcast #${notice.bmsg_id}`,
      campaign_description: notice.message_body,
      target_scope: notice.target_scope || 'ALL',
      is_all_district: notice.is_all_district || 'Y',
      is_all_block: 'Y',
      is_all_panchayat: 'Y',
      submit_for_verification: true,
      updated_by: this.currentUserId
    }).subscribe({
      next: (res) => {
        if (res?.status) {
          this.successMessage = `Notice #${notice.bmsg_id} submitted for verification.`;
          this.loadBroadcastMessages();
        } else {
          this.errorMessage = res?.message || 'Failed to submit for verification.';
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error submitting for verification:', err);
        this.errorMessage = 'Error submitting for verification.';
        this.cdr.detectChanges();
      }
    });
  }

  openVerifyModal(notice: BroadcastMessageData): void {
    this.activeNoticeForAction = notice;
    this.verifyDecision = 'Y';
    this.verifyRemarks = '';
    this.verifyRejectionReason = '';
    this.showVerifyModal = true;
  }

  closeVerifyModal(): void {
    if (!this.isSubmittingAction) {
      this.showVerifyModal = false;
      this.activeNoticeForAction = null;
    }
  }

  executeVerify(): void {
    if (!this.activeNoticeForAction) return;

    if (this.verifyDecision === 'N' && !this.verifyRejectionReason.trim()) {
      alert('A rejection reason is mandatory when rejecting a notice.');
      return;
    }

    this.isSubmittingAction = true;
    const notice = this.activeNoticeForAction;

    if (notice.campaign_id) {
      this.campaignService.verifyCampaign({
        campaign_id: notice.campaign_id,
        is_verified: this.verifyDecision,
        remarks: this.verifyRemarks.trim(),
        rejection_reason: this.verifyDecision === 'N' ? this.verifyRejectionReason.trim() : undefined,
        verified_by: this.currentUserId
      }).subscribe({
        next: (res) => {
          this.isSubmittingAction = false;
          this.showVerifyModal = false;
          this.activeNoticeForAction = null;
          if (res?.status) {
            this.successMessage = this.verifyDecision === 'Y'
              ? `Notice #${notice.bmsg_id} verified and forwarded to Approver.`
              : `Notice #${notice.bmsg_id} rejected and returned to Maker.`;
            this.loadBroadcastMessages();
          } else {
            this.errorMessage = res?.message || 'Verification update failed.';
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isSubmittingAction = false;
          console.error('Verification error:', err);
          this.errorMessage = err?.error?.message || 'Error occurred during verification.';
          this.cdr.detectChanges();
        }
      });
    } else {
      this.messageService.updateBroadcastVerification(notice.bmsg_id, this.verifyDecision === 'Y').subscribe({
        next: (res) => {
          this.isSubmittingAction = false;
          this.showVerifyModal = false;
          this.activeNoticeForAction = null;
          if (res?.status) {
            this.successMessage = `Notice #${notice.bmsg_id} verification updated.`;
            this.loadBroadcastMessages();
          } else {
            this.errorMessage = res?.message || 'Verification failed.';
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isSubmittingAction = false;
          console.error('Verification error:', err);
          this.errorMessage = 'Error occurred during verification.';
          this.cdr.detectChanges();
        }
      });
    }
  }

  openApproveModal(notice: BroadcastMessageData): void {
    this.activeNoticeForAction = notice;
    this.approveDecision = 'Y';
    this.approveRemarks = '';
    this.approveRejectionReason = '';
    this.showApproveModal = true;
  }

  closeApproveModal(): void {
    if (!this.isSubmittingAction) {
      this.showApproveModal = false;
      this.activeNoticeForAction = null;
    }
  }

  executeApprove(): void {
    if (!this.activeNoticeForAction) return;

    if (this.approveDecision === 'N' && !this.approveRejectionReason.trim()) {
      alert('A rejection reason is mandatory when rejecting a notice.');
      return;
    }

    this.isSubmittingAction = true;
    const notice = this.activeNoticeForAction;

    if (notice.campaign_id) {
      this.campaignService.approveCampaign({
        campaign_id: notice.campaign_id,
        is_approved: this.approveDecision,
        remarks: this.approveRemarks.trim(),
        rejection_reason: this.approveDecision === 'N' ? this.approveRejectionReason.trim() : undefined,
        approved_by: this.currentUserId
      }).subscribe({
        next: (res) => {
          this.isSubmittingAction = false;
          this.showApproveModal = false;
          this.activeNoticeForAction = null;
          if (res?.status) {
            this.successMessage = this.approveDecision === 'Y'
              ? `Notice #${notice.bmsg_id} approved for dispatch!`
              : `Notice #${notice.bmsg_id} rejected by Approver.`;
            this.loadBroadcastMessages();
          } else {
            this.errorMessage = res?.message || 'Approval update failed.';
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isSubmittingAction = false;
          console.error('Approval error:', err);
          this.errorMessage = err?.error?.message || 'Error occurred during approval.';
          this.cdr.detectChanges();
        }
      });
    } else {
      this.messageService.updateBroadcastApproval(notice.bmsg_id, this.approveDecision === 'Y').subscribe({
        next: (res) => {
          this.isSubmittingAction = false;
          this.showApproveModal = false;
          this.activeNoticeForAction = null;
          if (res?.status) {
            this.successMessage = `Notice #${notice.bmsg_id} approval updated.`;
            this.loadBroadcastMessages();
          } else {
            this.errorMessage = res?.message || 'Approval failed.';
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isSubmittingAction = false;
          console.error('Approval error:', err);
          this.errorMessage = 'Error occurred during approval.';
          this.cdr.detectChanges();
        }
      });
    }
  }

  // ==========================================
  // DISPATCH (SEND NOW) & CANCELLATION
  // ==========================================
  sendNow(notice: BroadcastMessageData): void {
    if (!notice.campaign_id) {
      alert('This notice is not linked to an active campaign pipeline.');
      return;
    }

    if (!confirm(`Are you sure you want to dispatch broadcast notice #${notice.bmsg_id} to citizen devices now via Firebase Cloud Messaging?`)) {
      return;
    }

    this.loading = true;
    this.campaignService.sendCampaign(notice.campaign_id).subscribe({
      next: (res) => {
        this.loading = false;
        if (res?.status) {
          this.successMessage = `Notice #${notice.bmsg_id} dispatch initiated successfully!`;
          this.loadBroadcastMessages();
        } else {
          this.errorMessage = res?.message || 'Failed to dispatch broadcast notice.';
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        console.error('Error dispatching notice:', err);
        this.errorMessage = err?.error?.message || 'Server error occurred during dispatch.';
        this.cdr.detectChanges();
      }
    });
  }

  openCancelModal(notice: BroadcastMessageData): void {
    this.activeNoticeForAction = notice;
    this.cancelReason = '';
    this.showCancelModal = true;
  }

  closeCancelModal(): void {
    this.showCancelModal = false;
    this.activeNoticeForAction = null;
  }

  executeCancel(): void {
    if (!this.activeNoticeForAction || !this.activeNoticeForAction.campaign_id) return;

    this.campaignService.cancelCampaign(this.activeNoticeForAction.campaign_id, this.cancelReason.trim()).subscribe({
      next: (res) => {
        this.showCancelModal = false;
        this.activeNoticeForAction = null;
        if (res?.status) {
          this.successMessage = 'Broadcast notice cancelled successfully.';
          this.loadBroadcastMessages();
        } else {
          this.errorMessage = res?.message || 'Failed to cancel notice.';
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.showCancelModal = false;
        this.activeNoticeForAction = null;
        console.error('Error cancelling notice:', err);
        this.errorMessage = 'Server error occurred during cancellation.';
        this.cdr.detectChanges();
      }
    });
  }

  // ==========================================
  // DELIVERY REPORT MODAL
  // ==========================================
  openDeliveryReport(notice: BroadcastMessageData): void {
    if (!notice.campaign_id) {
      alert('Delivery report is only available for notices with campaign tracking.');
      return;
    }

    this.showReportModal = true;
    this.isLoadingReport = true;
    this.selectedReport = null;
    this.reportStatusFilter = 'ALL';
    this.reportSearchTerm = '';

    this.campaignService.getDeliveryReport(notice.campaign_id).subscribe({
      next: (res) => {
        this.isLoadingReport = false;
        if (res?.status) {
          this.selectedReport = res.data;
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoadingReport = false;
        console.error('Error loading delivery report:', err);
        this.cdr.detectChanges();
      }
    });
  }

  closeReportModal(): void {
    this.showReportModal = false;
    this.selectedReport = null;
  }

  get deliverySuccessRate(): number {
    if (!this.selectedReport || !this.selectedReport.total_recipients_targeted) return 0;
    return Math.round((this.selectedReport.total_sent_success / this.selectedReport.total_recipients_targeted) * 100);
  }

  get filteredReportLogs(): any[] {
    if (!this.selectedReport?.delivery_logs) return [];
    let list = this.selectedReport.delivery_logs;

    if (this.reportStatusFilter !== 'ALL') {
      list = list.filter((l: any) => ((l.status || '').toUpperCase() === this.reportStatusFilter));
    }

    if (this.reportSearchTerm.trim()) {
      const q = this.reportSearchTerm.trim().toLowerCase();
      list = list.filter((l: any) =>
        (l.device_id && l.device_id.toLowerCase().includes(q)) ||
        (l.user_id && l.user_id.toLowerCase().includes(q)) ||
        (l.fcm_token && l.fcm_token.toLowerCase().includes(q))
      );
    }

    return list;
  }

  // ==========================================
  // AUDIT TRAIL MODAL
  // ==========================================
  openAuditHistory(notice: BroadcastMessageData): void {
    if (!notice.campaign_id) {
      alert('Audit history is available for notices linked to campaign lifecycle.');
      return;
    }

    this.showAuditModal = true;
    this.isLoadingAudit = true;
    this.auditHistory = [];
    this.activeNoticeForAction = notice;

    this.campaignService.getAuditHistory(notice.campaign_id).subscribe({
      next: (res) => {
        this.isLoadingAudit = false;
        if (res?.status && Array.isArray(res.data)) {
          this.auditHistory = res.data;
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoadingAudit = false;
        console.error('Error loading audit history:', err);
        this.cdr.detectChanges();
      }
    });
  }

  closeAuditModal(): void {
    this.showAuditModal = false;
    this.auditHistory = [];
    this.activeNoticeForAction = null;
  }

  // ==========================================
  // DELETE STATE
  // ==========================================
  confirmDelete(notice: BroadcastMessageData): void {
    this.noticeToDelete = notice;
    this.showDeleteModal = true;
  }

  closeDeleteModal(): void {
    if (this.deletingId === null) {
      this.showDeleteModal = false;
      this.noticeToDelete = null;
    }
  }

  executeDelete(): void {
    if (!this.noticeToDelete || this.deletingId !== null) return;

    const noticeId = this.noticeToDelete.bmsg_id;
    this.deletingId = noticeId;
    this.errorMessage = '';

    this.messageService.updateBroadcastDeletion(noticeId, true).subscribe({
      next: (res) => {
        this.deletingId = null;
        this.showDeleteModal = false;
        this.noticeToDelete = null;

        if (res && res.status) {
          this.successMessage = res.message || `Broadcast notice #${noticeId} deleted successfully.`;
          this.loadBroadcastMessages();
        } else {
          this.errorMessage = res?.message || 'Failed to delete broadcast notice.';
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.deletingId = null;
        this.showDeleteModal = false;
        this.noticeToDelete = null;
        console.error('Error deleting broadcast notice:', err);
        this.errorMessage = err?.error?.message || 'Server error occurred while deleting broadcast notice.';
        this.cdr.detectChanges();
      }
    });
  }

  closeSuccessModal(): void {
    this.showSuccessModal = false;
  }
}
