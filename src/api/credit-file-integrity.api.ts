import { apiClient } from './client';

export type IntegrityStatus = 'PASS' | 'WARN' | 'FAIL';

export interface IntegrityCheck {
  ma: string;
  nhan: string;
  trangThai: IntegrityStatus;
  chiTiet: string;
}

export interface IntegrityIssue {
  ma: string;
  tieuDe: string;
  chiTiet: string;
  mucDo: IntegrityStatus;
  hanhDong?: string;
}

export interface IntegrityDocument {
  maTaiLieu: number;
  loaiTaiLieu: string;
  tenTapTin: string;
  phienBan: number;
  trangThaiXacMinh: string;
  duongDanHopLe: boolean;
}

export interface DecisionAssuranceResult {
  trangThai: 'DAT_KIEM_SOAT' | 'CAN_XEM_XET' | 'KHONG_NHAT_QUAN' | 'CHUA_DU_DU_LIEU';
  nhan: string;
  mucDo: 'LOW' | 'MEDIUM' | 'HIGH';
  coTheChotQuyetDinh: boolean;
  canEscalate: boolean;
  viPham: string[];
  khoangTrongBangChung: string[];
  cauHoiCanLamRo: string[];
  nguonKiemTra: string;
}

export interface CreditFileIntegrityResult {
  maHoSo: number;
  maHoSoHienThi: string;
  tenKhachHang: string;
  diemSanSang: number;
  trangThai: string;
  nguonPhanTich: 'GEMINI_HYBRID' | 'RULE_ENGINE_FALLBACK';
  geminiEnabled: boolean;
  metadata: {
    source: string;
    provider: string;
    modelVersion: string;
    ruleVersion: string;
    promptVersion: string;
    isReadOnly: boolean;
    requiresHumanReview: boolean;
    fallbackUsed: boolean;
    fallbackReason?: string | null;
    processingTimeMs?: number | null;
    limitations: string[];
  };
  decisionAssurance: DecisionAssuranceResult;
  canNguoiDungXemXet: boolean;
  tomTat: string;
  kiemTra: IntegrityCheck[];
  vanDe: IntegrityIssue[];
  hanhDongDeXuat: string[];
  taiLieu: IntegrityDocument[];
  generatedAt: string;
}

export const creditFileIntegrityApi = {
  analyze: (hoSoId: number) =>
    apiClient.get<CreditFileIntegrityResult>(`/credit-file-integrity/ho-so/${hoSoId}/analysis`),
};
