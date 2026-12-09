import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { CryptoService } from '../../services/crypto.service';
import { DistrictService } from '../../services/district';
import { BlockService } from '../../services/block';
import { MasterService } from '../../services/master';
import { PortalService } from '../../services/portal';

interface EmployeeRecord {
  empId: number;
  empCode: string | null;
  portalId: number | null;
  userTypeId: number | null;
  userCategoryId: number | null;
  designationId: number | null;
  empName: string;
  mobileNumber: string | null;
  emailId: string | null;
  userRole: string | null;
  userLevel: string | null;
  distCode: string | null;
  blockCode: string | null;
  panchayatCode: string | null;
  areaType: string | null;
  placeOfPosting: string | null;
  createdBy: string | null;
  createdDate: string | null;
  isActive: string | null;
}

interface EmployeeForm {
  empCode: string;
  portalId: string;
  userTypeId: string;
  userCategoryId: string;
  designationId: string;
  empName: string;
  mobileNumber: string;
  emailId: string;
  userRole: string;
  userLevel: string;
  distCode: string;
  blockCode: string;
  panchayatCode: string;
  areaType: string;
  placeOfPosting: string;
}

interface DropdownOption { code: string; name: string; }

const emptyForm = (): EmployeeForm => ({
  empCode: '', portalId: '', userTypeId: '', userCategoryId: '', designationId: '', empName: '',
  mobileNumber: '', emailId: '', userRole: '', userLevel: '', distCode: '', blockCode: '',
  panchayatCode: '', areaType: '', placeOfPosting: ''
});

@Component({
  selector: 'app-employee-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './employee-list.html',
  styleUrl: './employee-list.css'
})
export class EmployeeListComponent implements OnInit {
  @Input() createOnly = false;
  @Output() employeeCreated = new EventEmitter<void>();
  private readonly http = inject(HttpClient);
  private readonly crypto = inject(CryptoService);
  private readonly districtService = inject(DistrictService);
  private readonly blockService = inject(BlockService);
  private readonly masterService = inject(MasterService);
  private readonly portalService = inject(PortalService);
  private readonly url = `${environment.apiUrl}/EmployeeList`;

  readonly employees = signal<EmployeeRecord[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly modalOpen = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly portals = signal<DropdownOption[]>([]);
  readonly userTypes = signal<DropdownOption[]>([]);
  readonly portalsLoading = signal(false);
  readonly userTypesLoading = signal(false);
  readonly portalError = signal('');
  readonly districts = signal<DropdownOption[]>([]);
  readonly blocks = signal<DropdownOption[]>([]);
  readonly panchayats = signal<DropdownOption[]>([]);
  readonly districtsLoading = signal(false);
  readonly blocksLoading = signal(false);
  readonly panchayatsLoading = signal(false);
  readonly locationError = signal('');
  form = emptyForm();

  ngOnInit(): void {
    if (!this.createOnly) this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.http.get<EmployeeRecord[]>(this.url).subscribe({
      next: rows => { this.employees.set(rows || []); this.loading.set(false); },
      error: response => {
        this.error.set(response?.error?.message || 'Unable to load employees.');
        this.loading.set(false);
      }
    });
  }

  openCreate(): void {
    this.form = emptyForm();
    this.portals.set([]);
    this.userTypes.set([]);
    this.portalError.set('');
    this.districts.set([]);
    this.blocks.set([]);
    this.panchayats.set([]);
    this.locationError.set('');
    this.error.set('');
    this.success.set('');
    this.modalOpen.set(true);
    this.loadPortals();
    this.loadDistricts();
  }

  loadPortals(): void {
    this.portalsLoading.set(true);
    this.portalError.set('');
    this.portalService.getPortals().subscribe({
      next: response => {
        const rows = Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : [];
        const options: DropdownOption[] = rows
          .filter((row: any) => row?.is_active !== 'N' && row?.isActive !== false)
          .map((row: any) => ({
            code: String(row?.portal_id ?? row?.portalId ?? '').trim(),
            name: String(row?.portal_name ?? row?.portalName ?? '').trim()
          }))
          .filter((item: DropdownOption) => item.code.length > 0 && item.name.length > 0)
          .sort((a: DropdownOption, b: DropdownOption) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        this.portals.set(options);
        this.portalsLoading.set(false);
      },
      error: () => {
        this.portals.set([]);
        this.portalsLoading.set(false);
        this.portalError.set('Unable to load portals.');
      }
    });
  }

  onPortalChange(portalId: string): void {
    this.form.portalId = portalId || '';
    this.form.userTypeId = '';
    this.userTypes.set([]);
    this.portalError.set('');
    if (!portalId) {
      this.userTypesLoading.set(false);
      return;
    }

    this.userTypesLoading.set(true);
    this.portalService.getUserType(portalId).subscribe({
      next: response => {
        if (this.form.portalId !== portalId) return;
        const rows = Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : [];
        const options: DropdownOption[] = rows
          .map((row: any) => ({
            code: String(row?.User_Type_ID ?? row?.user_type_id ?? row?.userTypeId ?? '').trim(),
            name: String(row?.User_Type_Name ?? row?.user_type_name ?? row?.userTypeName ?? '').trim()
          }))
          .filter((item: DropdownOption) => item.code.length > 0 && item.name.length > 0)
          .sort((a: DropdownOption, b: DropdownOption) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        this.userTypes.set(options);
        this.userTypesLoading.set(false);
      },
      error: () => {
        if (this.form.portalId !== portalId) return;
        this.userTypes.set([]);
        this.userTypesLoading.set(false);
        this.portalError.set('Unable to load user types for the selected portal.');
      }
    });
  }

  loadDistricts(): void {
    this.districtsLoading.set(true);
    this.locationError.set('');
    this.ensureClientAesKey();
    this.districtService.getDistrictList().subscribe({
      next: response => {
        this.districts.set(this.normalizeOptions(response?.data ?? response, 'district'));
        this.districtsLoading.set(false);
      },
      error: () => {
        this.districts.set([]);
        this.districtsLoading.set(false);
        this.locationError.set('Unable to load districts.');
      }
    });
  }

  onDistrictChange(code: string): void {
    this.form.distCode = code || '';
    this.form.blockCode = '';
    this.form.panchayatCode = '';
    this.blocks.set([]);
    this.panchayats.set([]);
    this.locationError.set('');
    if (!code) { this.blocksLoading.set(false); this.panchayatsLoading.set(false); return; }

    this.blocksLoading.set(true);
    this.blockService.getBlockList(code).subscribe({
      next: response => {
        if (this.form.distCode !== code) return;
        this.blocks.set(this.normalizeOptions(response?.data ?? response, 'block'));
        this.blocksLoading.set(false);
      },
      error: () => {
        if (this.form.distCode !== code) return;
        this.blocks.set([]);
        this.blocksLoading.set(false);
        this.locationError.set('Unable to load blocks for the selected district.');
      }
    });
  }

  onBlockChange(code: string): void {
    this.form.blockCode = code || '';
    this.form.panchayatCode = '';
    this.panchayats.set([]);
    this.locationError.set('');
    if (!code) { this.panchayatsLoading.set(false); return; }

    this.panchayatsLoading.set(true);
    this.masterService.getPanchayatList(code).subscribe({
      next: response => {
        if (this.form.blockCode !== code) return;
        this.panchayats.set(this.normalizeOptions(response?.data ?? response, 'panchayat'));
        this.panchayatsLoading.set(false);
      },
      error: () => {
        if (this.form.blockCode !== code) return;
        this.panchayats.set([]);
        this.panchayatsLoading.set(false);
        this.locationError.set('Unable to load panchayats for the selected block.');
      }
    });
  }

  onPanchayatChange(code: string): void {
    this.form.panchayatCode = code || '';
    if (code) this.form.areaType = 'R';
  }

  private normalizeOptions(response: any, kind: 'district' | 'block' | 'panchayat'): DropdownOption[] {
    if (!Array.isArray(response)) return [];
    const codeKeys = kind === 'district'
      ? ['district_Code', 'dist_code', 'DistCode', 'distCode', 'District_Code', 'district_code']
      : kind === 'block' ? ['blockCode', 'BlockCode', 'block_code']
      : ['panchayatCode', 'PanchayatCode'];
    const nameKeys = kind === 'district'
      ? ['district_Name', 'dist_name', 'DistrictName', 'districtName', 'District_Name', 'district_name']
      : kind === 'block' ? ['blockName', 'BlockName', 'block_name']
      : ['panchayatName', 'PanchayatName'];
    return response.map((row: any) => {
      const rawCode = codeKeys.map(key => row?.[key]).find(value => value !== undefined && value !== null && value !== '');
      const rawName = nameKeys.map(key => row?.[key]).find(value => value !== undefined && value !== null && value !== '');
      return {
        code: rawCode === undefined ? '' : this.decrypt(rawCode),
        name: rawName === undefined ? '' : this.decrypt(rawName)
      };
    }).filter((item: DropdownOption) => item.code.length > 0 && item.name.trim().length > 0)
      .sort((a: DropdownOption, b: DropdownOption) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }

  private decrypt(value: unknown): string {
    const text = String(value ?? '');
    const key = localStorage.getItem('clientAES');
    if (!text || !key) return text;
    try { return this.crypto.decryptAES(text, key) || text; }
    catch { return text; }
  }

  private ensureClientAesKey(): void {
    if (!localStorage.getItem('clientAES')) {
      localStorage.setItem('clientAES', this.crypto.generateAESKey());
    }
  }

  closeCreate(): void {
    if (!this.saving()) this.modalOpen.set(false);
  }

  save(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    const payload = {
      ...this.form,
      portalId: this.toNullableNumber(this.form.portalId),
      userTypeId: this.toNullableNumber(this.form.userTypeId),
      userCategoryId: this.toNullableNumber(this.form.userCategoryId),
      designationId: this.toNullableNumber(this.form.designationId)
    };
    this.http.post<{ message?: string }>(this.url, payload).subscribe({
      next: response => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.success.set(response?.message || 'Employee added.');
        if (this.createOnly) this.employeeCreated.emit();
        else this.load();
      },
      error: response => {
        this.saving.set(false);
        this.error.set(response?.error?.message || 'Unable to add employee.');
      }
    });
  }

  private toNullableNumber(value: string | number | null | undefined): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
}
