import { apiClient } from './client';

export interface PheDuyet {
  maPheDuyet: number;
  maHoSo: number;
  maNguoiPheDuyet: number;
  quyetDinh: string;
  soTienDuocDuyet: number;
  laiSuatDuocDuyet: number;
  dieuKienPheDuyet?: string;
  lyDoTuChoi?: string;
  ngayPheDuyet: string;
}

export interface CreatePheDuyetDTO {
  maHoSo: number;
  quyetDinh: string;
  soTienDuocDuyet: number;
  laiSuatDuocDuyet: number;
  dieuKienPheDuyet?: string;
  lyDoTuChoi?: string;
}

/** Trạng thái một kiểm tra nghiệp vụ trong trợ lý quyết định. */
export type AdvisorCheckStatus = 'PASS' | 'WARN' | 'FAIL';

export interface AdvisorCheck {
  ma: string;
  nhan: string;
  trangThai: AdvisorCheckStatus;
  chiTiet: string;
}

/** Khuyến nghị tổng hợp của trợ lý quyết định tín dụng. */
export type AdvisorVerdict = 'DUYET' | 'XEM_XET' | 'TU_CHOI';

export interface DecisionAssurance {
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

export interface ApprovalAdvisor {
  khangKhuyenDinh: AdvisorVerdict;
  diemTinDong: number;
  soTienDeNghiDuyet: number;
  laiSuatDeNghi?: number;
  tomTat: string;
  kiemTra: AdvisorCheck[];
  decisionAssurance: DecisionAssurance;
}

export interface ApprovalScenarioRequest {
  soTienDeNghi: number;
  kyHanThang: number;
  thuNhapThang: number;
  chiPhiHangThang: number;
  giaTriTaiSanBaoDam: number;
  laiSuatNam: number;
}

export interface ApprovalScenarioValues extends ApprovalScenarioRequest {
  khoanTraHangThang: number;
  tyLeNoThuNhap?: number;
  tyLeVayGiaTriTS?: number;
}

export interface ApprovalScenarioResult {
  giaTri: ApprovalScenarioValues;
  khuyenNghi: ApprovalAdvisor;
}

export interface ApprovalScenarioComparison {
  hienTai: ApprovalScenarioResult;
  moPhong: ApprovalScenarioResult;
}

export interface ApprovalScenarioSnapshot {
  maHoSo: number;
  maHoSoHienThi: string;
  tenKhachHang: string;
  giaTriHienTai: ApprovalScenarioValues;
  khuyenNghiHienTai: ApprovalAdvisor;
}

export interface CreditCopilotEvidence {
  ma: string;
  tieuDe: string;
  chiTiet: string;
  mucDo: string;
}

export interface CreditCopilotSource {
  loai: string;
  moTa: string;
}

export interface CreditAnalysisMetadata {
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
}

export interface CreditCopilotResult {
  maHoSoHienThi: string;
  nguonPhanTich: 'GEMINI_HYBRID' | 'RULE_ENGINE_FALLBACK';
  aiEnabled: boolean;
  metadata: CreditAnalysisMetadata;
  decisionAssurance: DecisionAssurance;
  tomTat: string;
  ketLuanRule: AdvisorVerdict;
  diemTinCay: number;
  canNguoiDungXemXet: boolean;
  diemTichCuc: CreditCopilotEvidence[];
  diemCanLuuY: CreditCopilotEvidence[];
  hanhDongDeXuat: string[];
  khoangTrongDuLieu: string[];
  nguonDuLieu: CreditCopilotSource[];
  kiemTraQuyTac: AdvisorCheck[];
  moHinhRuiRo: RiskModelPrediction;
  generatedAt: string;
}

export interface RiskModelEvaluation {
  validationSamples: number;
  validationAccuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  truePositive: number;
  trueNegative: number;
  falsePositive: number;
  falseNegative: number;
  dataBalanceStatus: string;
  modelStatus: string;
}

export interface RiskModelPrediction {
  available: boolean;
  modelType: string;
  modelVersion: string;
  trainingSamples: number;
  positiveSamples: number;
  negativeSamples: number;
  defaultRiskScore: number;
  probabilityOfDefault: number;
  confidence: number;
  riskBand: string;
  trainingAccuracy: number;
  evaluation: RiskModelEvaluation;
  trainingLabelDefinition: string;
  mainRiskFactors: string[];
  dataLimitations: string[];
  message: string;
}

export const pheDuyetApi = {
  getByHoSo: (hoSoId: number) =>
    apiClient.get<PheDuyet>(`/phe-duyet/ho-so/${hoSoId}`),

  getAdvisor: (hoSoId: number) =>
    apiClient.get<ApprovalAdvisor>(`/phe-duyet/tro-ly/${hoSoId}`),

  getScenarioSnapshot: (hoSoId: number) =>
    apiClient.get<ApprovalScenarioSnapshot>(`/phe-duyet/mo-phong/${hoSoId}`),

  getCreditCopilot: (hoSoId: number) =>
    apiClient.get<CreditCopilotResult>(`/credit-copilot/ho-so/${hoSoId}/analysis`),

  runScenario: (hoSoId: number, data: ApprovalScenarioRequest) =>
    apiClient.post<ApprovalScenarioComparison>(`/phe-duyet/mo-phong/${hoSoId}`, data),

  create: (data: CreatePheDuyetDTO) =>
    apiClient.post<PheDuyet>('/phe-duyet', data),
};
