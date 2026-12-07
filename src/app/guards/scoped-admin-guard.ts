import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const scopedAdminGuard: CanActivateFn = () => {
  const role = (localStorage.getItem('Role') || '').trim().toUpperCase();
  const userId = (localStorage.getItem('UserId') || '').trim().toUpperCase();
  const scopeApprover = ['APR', 'APPROVER'].includes(role) && userId.endsWith('_APR');
  return ['GADM', 'SADM'].includes(role) || scopeApprover
    ? true : inject(Router).createUrlTree(['/dashboard']);
};
