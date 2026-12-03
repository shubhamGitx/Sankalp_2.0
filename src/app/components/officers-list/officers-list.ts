import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface Officer {
  officerId: number;
  ec: string;
  officerName: string;
  designation: string | null;
  placeOfPosting: string | null;
  mobileNo: string | null;
  emailAddress: string | null;
}

@Component({
  selector: 'app-officers-list',
  standalone: true,
  templateUrl: './officers-list.html',
  styleUrl: './officers-list.css'
})
export class OfficersListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly officers = signal<Officer[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  ngOnInit(): void { this.loadOfficers(); }

  loadOfficers(): void {
    this.loading.set(true);
    this.error.set('');
    this.http.get<Officer[]>(`${environment.apiUrl}/Officers`).subscribe({
      next: officers => { this.officers.set(officers); this.loading.set(false); },
      error: () => { this.error.set('Unable to load officers. Please try again.'); this.loading.set(false); }
    });
  }
}
