import { Component, EventEmitter, Input, LOCALE_ID, OnInit, Output, computed, inject, signal } from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { CryptoService } from '../../services/crypto.service';
import { DistrictService } from '../../services/district';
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
  userLevel: string | null;
  distCode: string | null;
  blockCode: string | null;
  panchayatCode: string | null;
  areaType: string | null;
  placeOfPosting: string | null;
  createdBy: string | null;
  createdDate: string | null;
  isActive: string | null;
  userCategoryName: string | null;
  designationName: string | null;
  userLevelName: string | null;
}

interface EmployeeForm {
  empCode: string;
  portalId: string;
  userCategoryId: string;
  designationId: string;
  empName: string;
  mobileNumber: string;
  emailId: string;
  userLevel: string;
  distCode: string;
  blockCode: string;
  panchayatCode: string;
  areaType: string;
  placeOfPosting: string;
}

interface DropdownOption { code: string; name: string; }
interface CategoryOption extends DropdownOption { categoryCode: string; }
interface PanchayatOption extends DropdownOption { areaType: string | null; }
interface UserCategory { userCategoryId: number; categoryName: string | null; categoryCode: string | null; isActive: string | null; }
interface Designation { designationId: number; designationName: string | null; isActive: string | null; }
interface UserLevel { userLevelCode: string | null; userLevelName: string | null; isActive: boolean | null; }
type EmployeeSortKey = 'empCode' | 'empName' | 'userCategoryName' | 'designationName' | 'mobileNumber' | 'emailId' | 'userLevelName' | 'placeOfPosting' | 'createdDate';

const emptyForm = (): EmployeeForm => ({
  empCode: '', portalId: '', userCategoryId: '', designationId: '', empName: '',
  mobileNumber: '', emailId: '', userLevel: '', distCode: '', blockCode: '',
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
  @Input() scopePortalId: number | null = null;
  @Input() scopePortalName = '';
  @Output() employeeCreated = new EventEmitter<void>();
  private readonly http = inject(HttpClient);
  private readonly locale = inject(LOCALE_ID);
  private readonly crypto = inject(CryptoService);
  private readonly districtService = inject(DistrictService);
  private readonly portalService = inject(PortalService);
  private readonly url = `${environment.apiUrl}/EmployeeList`;
  private designationRequestId = 0;

  readonly employees = signal<EmployeeRecord[]>([]);
  readonly searchTerm = signal('');
  readonly selectedDesignation = signal('');
  readonly gridDesignations = signal<DropdownOption[]>([]);
  readonly gridDesignationsLoading = signal(false);
  readonly gridDesignationError = signal('');
  readonly filteredEmployees = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const designation = this.selectedDesignation();
    const rows = this.employees();
    if (!query && !designation) return rows;
    return rows.filter(employee => {
      if (designation && String(employee.designationId ?? '') !== designation) return false;
      if (!query) return true;
      const date = employee.createdDate && !Number.isNaN(Date.parse(employee.createdDate))
        ? formatDate(employee.createdDate, 'dd MMM yyyy, hh:mm a', this.locale) : '';
      return [employee.empCode, employee.empName, employee.userCategoryName, employee.designationName,
        employee.mobileNumber, employee.emailId, employee.userLevelName || employee.userLevel,
        employee.placeOfPosting, date, employee.createdDate]
        .some(value => value?.toLowerCase().includes(query));
    });
  });
  readonly columns: { key: EmployeeSortKey; label: string }[] = [
    { key: 'empCode', label: 'Employee code' }, { key: 'empName', label: 'Name' },
    { key: 'userCategoryName', label: 'Employee category' }, { key: 'designationName', label: 'Designation' },
    { key: 'mobileNumber', label: 'Mobile number' }, { key: 'emailId', label: 'Email' },
    { key: 'userLevelName', label: 'Employee posting level' },
    { key: 'placeOfPosting', label: 'Place of posting' }, { key: 'createdDate', label: 'Created date' }
  ];
  readonly sortKey = signal<EmployeeSortKey | null>(null);
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
  readonly sortedEmployees = computed(() => {
    const key = this.sortKey();
    const rows = this.filteredEmployees();
    if (!key) return rows;
    const direction = this.sortDirection() === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const left = (key === 'userLevelName' ? a.userLevelName || a.userLevel : a[key])?.trim() || '';
      const right = (key === 'userLevelName' ? b.userLevelName || b.userLevel : b[key])?.trim() || '';
      if (!left || !right) return left ? -1 : right ? 1 : 0;
      return direction * left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' });
    });
  });
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly modalOpen = signal(false);
  readonly submitAttempted = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly portals = signal<DropdownOption[]>([]);
  readonly userCategories = signal<CategoryOption[]>([]);
  readonly userCategoriesLoading = signal(false);
  readonly userCategoryError = signal('');
  readonly userLevels = signal<DropdownOption[]>([]);
  readonly userLevelsLoading = signal(false);
  readonly userLevelError = signal('');
  readonly designations = signal<DropdownOption[]>([]);
  readonly designationsLoading = signal(false);
  readonly designationError = signal('');
  readonly portalsLoading = signal(false);
  readonly portalError = signal('');
  readonly districts = signal<DropdownOption[]>([]);
  readonly blocks = signal<DropdownOption[]>([]);
  readonly panchayats = signal<PanchayatOption[]>([]);
  readonly districtsLoading = signal(false);
  readonly blocksLoading = signal(false);
  readonly panchayatsLoading = signal(false);
  readonly locationError = signal('');
  form = emptyForm();

  ngOnInit(): void {
    if (!this.createOnly) {
      this.load();
      this.loadGridDesignations();
    }
  }

  loadGridDesignations(): void {
    this.gridDesignationsLoading.set(true);
    this.gridDesignationError.set('');
    this.http.get<Designation[]>(`${environment.apiUrl}/Designation`).subscribe({
      next: rows => {
        this.gridDesignations.set((rows || [])
          .filter(row => row.designationId != null && !!row.designationName?.trim())
          .map(row => ({ code: String(row.designationId), name: row.designationName!.trim() }))
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })));
        this.gridDesignationsLoading.set(false);
      },
      error: () => {
        this.gridDesignations.set([]);
        this.gridDesignationsLoading.set(false);
        this.gridDesignationError.set('Unable to load designation filter.');
      }
    });
  }

  sortBy(key: EmployeeSortKey): void {
    if (this.sortKey() === key) this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    else { this.sortKey.set(key); this.sortDirection.set('asc'); }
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
    this.submitAttempted.set(false);
    this.designationRequestId++;
    this.form = emptyForm();
    this.portals.set([]);
    this.userCategories.set([]);
    this.userCategoryError.set('');
    this.userLevels.set([]);
    this.userLevelError.set('');
    this.designations.set([]);
    this.designationsLoading.set(false);
    this.designationError.set('');
    this.portalError.set('');
    this.districts.set([]);
    this.blocks.set([]);
    this.panchayats.set([]);
    this.locationError.set('');
    this.error.set('');
    this.success.set('');
    this.modalOpen.set(true);
    if (this.createOnly && this.scopePortalId != null) {
      this.portals.set([{ code: String(this.scopePortalId), name: this.scopePortalName }]);
      this.onPortalChange(String(this.scopePortalId));
    } else if (!this.createOnly) {
      this.loadPortals();
    }
    this.loadDistricts();
    this.loadUserCategories();
    this.loadUserLevels();
  }

  loadUserLevels(): void {
    this.userLevelsLoading.set(true);
    this.userLevelError.set('');
    this.http.get<UserLevel[]>(`${environment.apiUrl}/UserLevel`).subscribe({
      next: rows => {
        this.userLevels.set((rows || [])
          .filter(row => row.isActive === true && !!row.userLevelCode?.trim() && !!row.userLevelName?.trim())
          .map(row => ({ code: row.userLevelCode!.trim(), name: row.userLevelName!.trim() })));
        this.userLevelsLoading.set(false);
      },
      error: () => {
        this.userLevels.set([]);
        this.userLevelsLoading.set(false);
        this.userLevelError.set('Unable to load user levels.');
      }
    });
  }

  loadUserCategories(): void {
    this.userCategoriesLoading.set(true);
    this.userCategoryError.set('');
    this.http.get<UserCategory[]>(`${environment.apiUrl}/UserCategory`).subscribe({
      next: rows => {
        this.userCategories.set((rows || [])
          .filter(row => String(row.isActive ?? '').trim().toUpperCase() === 'Y' && !!row.categoryName?.trim())
          .map(row => ({ code: String(row.userCategoryId), name: row.categoryName!.trim(), categoryCode: (row.categoryCode || '').trim().toUpperCase() })));
        this.userCategoriesLoading.set(false);
      },
      error: () => {
        this.userCategories.set([]);
        this.userCategoriesLoading.set(false);
        this.userCategoryError.set('Unable to load employee categories.');
      }
    });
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
        this.portalError.set('Unable to load departments.');
      }
    });
  }

  onPortalChange(portalId: string): void {
    this.form.portalId = portalId || '';
    this.portalError.set('');
  }

  onUserCategoryChange(categoryId: string): void {
    this.form.userCategoryId = categoryId || '';
    if (this.isOutsourceCategory()) this.form.empCode = '';
    this.form.designationId = '';
    this.designations.set([]);
    this.designationError.set('');
    const requestId = ++this.designationRequestId;
    if (!categoryId) { this.designationsLoading.set(false); return; }
    this.designationsLoading.set(true);
    this.http.get<Designation[]>(`${environment.apiUrl}/Designation`, { params: { userCategoryId: categoryId } }).subscribe({
      next: rows => {
        if (requestId !== this.designationRequestId) return;
        this.designations.set((rows || [])
          .filter(row => String(row.isActive ?? '').trim().toUpperCase() === 'Y' && !!row.designationName?.trim())
          .map(row => ({ code: String(row.designationId), name: row.designationName!.trim() })));
        this.designationsLoading.set(false);
      },
      error: () => {
        if (requestId !== this.designationRequestId) return;
        this.designations.set([]);
        this.designationsLoading.set(false);
        this.designationError.set('Unable to load designations.');
      }
    });
  }

  isOutsourceCategory(): boolean {
    return this.userCategories().some(category => category.code === this.form.userCategoryId && category.categoryCode === 'OUTSOURCE');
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

  onUserLevelChange(level: string): void {
    this.form.userLevel = level;
    this.form.distCode = '';
    this.form.blockCode = '';
    this.form.panchayatCode = '';
    this.form.areaType = '';
    this.blocks.set([]);
    this.panchayats.set([]);
    this.blocksLoading.set(false);
    this.panchayatsLoading.set(false);
    this.locationError.set('');
  }

  onDistrictChange(code: string): void {
    this.form.distCode = code || '';
    this.form.blockCode = '';
    this.form.panchayatCode = '';
    this.form.areaType = '';
    this.blocks.set([]);
    this.panchayats.set([]);
    this.blocksLoading.set(false);
    this.panchayatsLoading.set(false);
    this.locationError.set('');
    if (!code || !['B', 'P'].includes(this.form.userLevel)) return;
    this.blocksLoading.set(true);
    this.http.get<DropdownOption[]>(`${environment.apiUrl}/EmployeeLocation/blocks`, { params: { districtCode: code } }).subscribe({
      next: rows => {
        if (this.form.distCode !== code || !['B', 'P'].includes(this.form.userLevel)) return;
        this.blocks.set(rows || []);
        this.blocksLoading.set(false);
      },
      error: () => {
        if (this.form.distCode !== code || !['B', 'P'].includes(this.form.userLevel)) return;
        this.blocksLoading.set(false);
        this.locationError.set('Unable to load blocks for the selected district.');
      }
    });
  }

  onBlockChange(code: string): void {
    this.form.blockCode = code || '';
    this.form.panchayatCode = '';
    this.form.areaType = '';
    this.panchayats.set([]);
    this.panchayatsLoading.set(false);
    this.locationError.set('');
    if (!code || this.form.userLevel !== 'P') return;
    const district = this.form.distCode;
    this.panchayatsLoading.set(true);
    this.http.get<PanchayatOption[]>(`${environment.apiUrl}/EmployeeLocation/panchayats`, { params: { districtCode: district, blockCode: code } }).subscribe({
      next: rows => {
        if (this.form.userLevel !== 'P' || this.form.blockCode !== code || this.form.distCode !== district) return;
        this.panchayats.set(rows || []);
        this.panchayatsLoading.set(false);
      },
      error: () => {
        if (this.form.userLevel !== 'P' || this.form.blockCode !== code || this.form.distCode !== district) return;
        this.panchayatsLoading.set(false);
        this.locationError.set('Unable to load panchayats for the selected block.');
      }
    });
  }

  onPanchayatChange(code: string): void {
    this.form.panchayatCode = code || '';
    this.form.areaType = this.panchayats().find(item => item.code === code)?.areaType?.trim().toUpperCase() || '';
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

  submit(employeeForm: NgForm): void {
    this.submitAttempted.set(true);
    employeeForm.control.markAllAsTouched();
    const f = this.form;
    if (employeeForm.invalid || !f.portalId || !f.userLevel || !f.userCategoryId ||
        !f.designationId || !f.empName.trim() || !f.mobileNumber.trim() || !f.emailId.trim() ||
        !f.placeOfPosting.trim() || (['D', 'B', 'P'].includes(f.userLevel) && !f.distCode) ||
        (['B', 'P'].includes(f.userLevel) && !f.blockCode) ||
        (f.userLevel === 'P' && (!f.panchayatCode || !f.areaType))) return;
    this.save();
  }

  save(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    const payload = {
      ...this.form,
      portalId: this.toNullableNumber(this.form.portalId),
      userTypeId: null,
      userCategoryId: this.toNullableNumber(this.form.userCategoryId),
      designationId: this.toNullableNumber(this.form.designationId),
      distCode: this.form.distCode || null,
      blockCode: this.form.blockCode || null,
      panchayatCode: this.form.panchayatCode || null,
      areaType: this.form.areaType || null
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
