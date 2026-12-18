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

export interface CreditFileIntegrityResult {
  maHoSo: number;
  maHoSoHienThi: string;
  tenKhachHang: string;
  diemSanSang: number;
  trangThai: string;
  nguonPhanTich: 'GEMINI_HYBRID' | 'RULE_ENGINE_FALLBACK';
  geminiEnabled: boolean;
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
