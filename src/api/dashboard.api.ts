import { apiClient } from './client';

export interface DashboardStats {
  tongKhachHang: number;
  tongHoSoVay: number;
  tongHopDong: number;
  tongGiaiNgan: number;
  hoSoMoi: number;
  hoSoDangXyLy: number;
  hoSoDaDuyet: number;
  hoSoTuChoi: number;
  tienGiaiNganThangNay: number;
  tiLeQuaHan: number;
}

export interface ChartData {
  label: string;
  value: number;
}

export interface HoSoTheoTrangThai {
  trangThai: string;
  soLuong: number;
  tongTien: number;
}

export interface TopKhachHang {
  maKhachHang: number;
  tenKh: string;
  soGiayTo: string;
  tongVay: number;
  soHopDong: number;
}

export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export interface RiskHeatmapItem {
  chiNhanh: string;
  trangThai: string;
  soLuong: number;
  tongNo: number;
  level: RiskLevel;
}

export type PortfolioStressScenario = 'THU_NHAP_GIAM' | 'TSDB_GIAM' | 'LAI_SUAT_TANG';

export interface PortfolioStressRequest {
  kichBan: PortfolioStressScenario;
  mucDoPhanTram: number;
}

export interface PortfolioStressResult {
  kichBan: PortfolioStressScenario;
  tenKichBan: string;
  mucDoPhanTram: number;
  tongHoSoPhanTich: number;
  soHoSoDuDuLieu: number;
  soHoSoBiAnhHuong: number;
  tongDuNoPhanTich: number;
  tongDuNoBiAnhHuong: number;
  dtiTrungBinhTruoc?: number | null;
  dtiTrungBinhSau?: number | null;
  ltvTrungBinhTruoc?: number | null;
  ltvTrungBinhSau?: number | null;
  hoSoBiAnhHuong: Array<{
    maHoSo: number;
    maHoSoHienThi: string;
    tenKhachHang: string;
    chiNhanh: string;
    soTien: number;
    chiSo: string;
    giaTriTruoc: number;
    giaTriSau: number;
    mucDo: string;
    lyDo: string;
  }>;
  theoChiNhanh: Array<{ chiNhanh: string; soHoSoBiAnhHuong: number; duNoBiAnhHuong: number }>;
}

export interface PortfolioStressRiskBriefResult {
  kichBan: PortfolioStressScenario;
  tenKichBan: string;
  mucDoPhanTram: number;
  nguonPhanTich: string;
  aiEnabled: boolean;
  metadata: {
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
  tomTat: string;
  uuTienRasoat: string[];
  chiNhanhCanChuY: Array<{ chiNhanh: string; nhanDinh: string; mucDo: string }>;
  cauHoiQuanTri: string[];
}

export interface CreditPolicyLabRequest {
  dtiCanhBao: number;
  dtiTuChoi: number;
  ltvCanhBao: number;
  ltvToiDa: number;
  hanMucL1: number;
}

export interface CreditPolicyLabResult {
  chinhSachHienTai: CreditPolicyLabRequest;
  chinhSachMoPhong: CreditPolicyLabRequest;
  tongHoSoPhanTich: number;
  soHoSoDuDuLieu: number;
  soHoSoThayDoi: number;
  soHoSoCaiThien: number;
  soHoSoXauDi: number;
  tongDuNoThayDoi: number;
  hoSoThayDoi: Array<{
    maHoSo: number;
    maHoSoHienThi: string;
    tenKhachHang: string;
    chiNhanh: string;
    soTienDeNghi: number;
    ketQuaHienTai: string;
    ketQuaMoPhong: string;
    lyDoThayDoi: string;
    chiTiet: string;
  }>;
}

export const dashboardApi = {
  getStats: () =>
    apiClient.get<DashboardStats>('/dashboard'),

  getHoSoByStatus: () =>
    apiClient.get<HoSoTheoTrangThai[]>('/dashboard/ho-so-theo-trang-thai'),

  getGiaiNganTheoThang: () =>
    apiClient.get<ChartData[]>('/dashboard/giai-ngan-theo-thang'),

  getTopKhachHang: (top = 10) =>
    apiClient.get<TopKhachHang[]>('/dashboard/top-khach-hang', { params: { top } }),

  getRiskHeatmap: () =>
    apiClient.get<RiskHeatmapItem[]>('/dashboard/risk-heatmap'),

  runPortfolioStressTest: (data: PortfolioStressRequest) =>
    apiClient.post<PortfolioStressResult>('/dashboard/portfolio-stress-test', data),

  runCreditPolicyLab: (data: CreditPolicyLabRequest) =>
    apiClient.post<CreditPolicyLabResult>('/dashboard/credit-policy-lab', data),

  generatePortfolioStressBrief: (data: PortfolioStressRequest) =>
    apiClient.post<PortfolioStressRiskBriefResult>('/dashboard/portfolio-stress-brief', data),
};
