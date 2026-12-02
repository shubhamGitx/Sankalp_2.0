import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  InsertBroadcastMessageRequest,
  InsertBroadcastMessageResponse,
  ForwardDraftMessagesResponse,
  UpdateBroadcastVerificationResponse
} from '../models/broadcast-message';
import {
  InsertInterestWiseMessageRequest,
  InsertInterestWiseMessageResponse,
  GetInterestWiseMessageRequest,
  GetInterestWiseMessageResponse
} from '../models/interest-message';
import { SendToUserRequest, SendToUserResponse } from '../models/map-user-portal';
import { environment } from '../../environments/environment';

export interface BroadcastListFilter {
  deviceId?: string;
  status?: string;
  portal_id?: number | null;
  user_type_id?: number | null;
  search_term?: string;
  from_date?: string;
  to_date?: string;
  is_active?: string;
  include_deleted?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class MessageService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiUrl; 
  private apiUrl = `${this.baseUrl}/Message`;
  private notificationApiUrl = `${this.baseUrl}/Notifications`;
  private masterApiUrl = `${this.baseUrl}/Master`;

  /**
   * Insert a broadcast message via JSON
   */
  insertBroadcastMessage(request: InsertBroadcastMessageRequest): Observable<InsertBroadcastMessageResponse> {
    return this.http.post<InsertBroadcastMessageResponse>(
      `${this.apiUrl}/InsertBroadcastMessage`,
      request
    );
  }

  /**
   * Insert a broadcast message with attachments (photo1, photo2, video, document, audio)
   * and optional targeting and scheduling properties.
   */
  insertBroadcastMessageWithAttachments(
    request: InsertBroadcastMessageRequest,
    files: Partial<Record<'photo1' | 'photo2' | 'video' | 'document' | 'audio', File>>
  ): Observable<InsertBroadcastMessageResponse> {
    const formData = new FormData();
    formData.append('message_head', request.message_head ?? '');
    formData.append('message_body', request.message_body);
    formData.append('mesg_type_id', String(request.mesg_type_id ?? ''));
    formData.append('entryby', request.entryby ?? 'Admin');

    if (request.validity_in_minutes != null) {
      formData.append('validity_in_minutes', String(request.validity_in_minutes));
    }
    if (request.target_scope) {
      formData.append('target_scope', request.target_scope);
    }
    if (request.portal_id != null) {
      formData.append('portal_id', String(request.portal_id));
    }
    if (request.user_type_id != null) {
      formData.append('user_type_id', String(request.user_type_id));
    }
    if (request.is_all_district) {
      formData.append('is_all_district', request.is_all_district);
    }
    if (request.district_codes) {
      formData.append('district_codes', request.district_codes);
    }
    if (request.start_date) {
      formData.append('start_date', request.start_date);
    }
    if (request.end_date) {
      formData.append('end_date', request.end_date);
    }
    if (request.scheduled_send_time) {
      formData.append('scheduled_send_time', request.scheduled_send_time);
    }
    if (request.submit_for_verification != null) {
      formData.append('submit_for_verification', String(request.submit_for_verification));
    }

    (Object.keys(files) as Array<keyof typeof files>).forEach(type => {
      const file = files[type];
      if (file) formData.append(type, file, file.name);
    });

    return this.http.post<InsertBroadcastMessageResponse>(
      `${this.apiUrl}/InsertBroadcastMessageWithAttachments`,
      formData
    );
  }

  /**
   * Retrieves broadcast messages with comprehensive filters (status, portal, user type, search, dates, active).
   */
  getBroadcastMessages(filter?: BroadcastListFilter | string): Observable<any> {
    let payload: any = { DeviceID: '' };

    if (typeof filter === 'string') {
      payload.DeviceID = filter.trim();
    } else if (filter) {
      payload = {
        DeviceID: filter.deviceId?.trim() || '',
        status: filter.status || undefined,
        portal_id: filter.portal_id != null ? filter.portal_id : undefined,
        user_type_id: filter.user_type_id != null ? filter.user_type_id : undefined,
        search_term: filter.search_term || undefined,
        from_date: filter.from_date || undefined,
        to_date: filter.to_date || undefined,
        is_active: filter.is_active || undefined,
        include_deleted: filter.include_deleted ?? false
      };
    }

    return this.http.post<any>(`${this.apiUrl}/GetBroadCastMessage`, payload);
  }

  getMessageTypes(): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/GetMessageType`, {});
  }

  forwardDraftMessages(bmsgIds: number[]): Observable<ForwardDraftMessagesResponse> {
    return this.http.post<ForwardDraftMessagesResponse>(`${this.apiUrl}/ForwardDraftMessages`, {
      bmsg_ids: bmsgIds,
      user_role: localStorage.getItem('Role') || '',
      action_by: localStorage.getItem('UserId') || localStorage.getItem('UserName') || ''
    });
  }

  updateBroadcastVerification(
    bmsgId: number,
    isVerified: boolean
  ): Observable<UpdateBroadcastVerificationResponse> {
    return this.http.post<UpdateBroadcastVerificationResponse>(`${this.apiUrl}/IsVerified`, {
      Bmsg_id: bmsgId,
      IsVerified: isVerified,
      VerifiedBy: localStorage.getItem('UserId') || localStorage.getItem('UserName') || 'Checker'
    });
  }

  updateBroadcastApproval(
    bmsgId: number,
    isApproved: boolean
  ): Observable<UpdateBroadcastVerificationResponse> {
    return this.http.post<UpdateBroadcastVerificationResponse>(`${this.apiUrl}/IsApproved`, {
      Bmsg_id: bmsgId,
      IsApproved: isApproved,
      ApprovedBy: localStorage.getItem('UserId') || localStorage.getItem('UserName') || 'Approver'
    });
  }

  updateBroadcastDeletion(
    bmsgId: number,
    isDeleted: boolean = true
  ): Observable<UpdateBroadcastVerificationResponse> {
    return this.http.post<UpdateBroadcastVerificationResponse>(`${this.apiUrl}/IsDelete`, {
      Bmsg_id: bmsgId,
      IsDeleted: isDeleted,
      DeletedBy: localStorage.getItem('UserId') || localStorage.getItem('UserName') || 'Admin'
    });
  }

  toggleActiveStatus(
    bmsgId: number,
    isActive: 'Y' | 'N'
  ): Observable<UpdateBroadcastVerificationResponse> {
    return this.http.post<UpdateBroadcastVerificationResponse>(`${this.apiUrl}/ToggleActive`, {
      bmsg_id: bmsgId,
      is_active: isActive,
      updated_by: localStorage.getItem('UserId') || localStorage.getItem('UserName') || 'Admin'
    });
  }

  updateValidity(
    bmsgId: number,
    validityInMinutes: number
  ): Observable<UpdateBroadcastVerificationResponse> {
    return this.http.post<UpdateBroadcastVerificationResponse>(`${this.apiUrl}/UpdateValidity`, {
      bmsg_id: bmsgId,
      validity_in_minutes: validityInMinutes,
      updated_by: localStorage.getItem('UserId') || localStorage.getItem('UserName') || 'Admin'
    });
  }

  sendToUser(request: SendToUserRequest): Observable<SendToUserResponse> {
    return this.http.post<SendToUserResponse>(`${this.notificationApiUrl}/send-to-user`, request);
  }

  insertInterestWiseMessage(request: InsertInterestWiseMessageRequest): Observable<InsertInterestWiseMessageResponse> {
    return this.http.post<InsertInterestWiseMessageResponse>(
      `${this.apiUrl}/InsertInterestWiseMessage`,
      request
    );
  }

  getInterestWiseMessages(interestId?: number): Observable<any> {
    const url = interestId ? `${this.apiUrl}/GetInterestWiseMessages?interestId=${interestId}` : `${this.apiUrl}/GetInterestWiseMessages`;
    return this.http.get<any>(url);
  }

  getInterestWiseMessage(request: GetInterestWiseMessageRequest): Observable<GetInterestWiseMessageResponse> {
    return this.http.post<GetInterestWiseMessageResponse>(
      `${this.apiUrl}/GetInterestWiseMessage`,
      request
    );
  }

  getInterestList(): Observable<any> {
    return this.http.post<any>(`${this.masterApiUrl}/GetInterestList`, {});
  }
}
