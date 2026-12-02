export interface InsertBroadcastMessageRequest {
  message_head?: string;
  message_body: string;
  photo1path?: string;
  photo2path?: string;
  videopath?: string;
  documentpath?: string;
  audiopath?: string;
  mesg_type_id?: number;
  entryby?: string;
  validity_in_minutes?: number;
  target_scope?: string;
  portal_id?: number;
  user_type_id?: number;
  is_all_district?: string;
  district_codes?: string;
  start_date?: string;
  end_date?: string;
  scheduled_send_time?: string;
  submit_for_verification?: boolean;
  client_key?: string;
}

export interface BroadcastMessageData {
  bmsg_id: number;
  msg_id: number;
  mesg_type_id?: number;
  message_head?: string;
  message_body: string;
  validity_in_minutes?: number;
  is_active?: string;
  portal_id?: number;
  user_type_id?: string;
  photo1path?: string;
  photo2path?: string;
  videopath?: string;
  documentpath?: string;
  audiopath?: string;
  entryby?: string;
  entrydate?: string;
  updatedby?: string;
  updateddate?: string;
  is_synced?: string;
  is_deleted?: string;
  is_all_district?: string;
  is_verified?: boolean;
  verified_by?: string;
  verified_date?: string;
  verified_ip?: string;
  is_approved?: boolean;
  approved_by?: string;
  approved_date?: string;
  approved_ip?: string;

  // Linked campaign attributes
  campaign_id?: number;
  campaign_status?: string;
  target_scope?: string;
  start_date?: string;
  end_date?: string;
  scheduled_send_time?: string;
  portal_name?: string;
  user_type_name?: string;
  total_recipients_targeted?: number;
  total_sent_success?: number;
  total_sent_failed?: number;
  total_skipped?: number;
  rejection_reason?: string;
  verified_remarks?: string;
  approved_remarks?: string;
}

export interface ForwardDraftMessagesResponse {
  status: boolean;
  message: string;
  processedCount: number;
}

export interface UpdateBroadcastVerificationResponse {
  status: boolean;
  message: string;
  bmsg_id?: number;
  is_verified?: boolean;
  is_approved?: boolean;
  is_deleted?: boolean;
  is_active?: string;
  validity_in_minutes?: number;
}

export interface InsertBroadcastMessageResponse {
  status: boolean;
  message: string;
  bmsg_id?: number;
  data?: BroadcastMessageData;
}
