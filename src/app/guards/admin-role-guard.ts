import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const adminRoleGuard: CanActivateFn = () =>
  (localStorage.getItem('Role') || '').trim().toUpperCase() === 'ADM'
    ? true : inject(Router).createUrlTree(['/dashboard']);
