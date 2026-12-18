/*
  DỮ LIỆU MÔ PHỎNG CHO ML RISK SCORING
  --------------------------------------
  Mục đích: bổ sung 36 mẫu để kiểm thử pipeline huấn luyện Logistic Regression.
  Phân bố: 24 mẫu không quá hạn + 12 mẫu quá hạn.

  CẢNH BÁO:
  - Đây là dữ liệu mô phỏng, không phải lịch sử tín dụng thật.
  - Không dùng cho nghiệp vụ thật hoặc để tuyên bố độ chính xác sản xuất.
  - Script không thay đổi schema, không tắt trigger và chỉ COMMIT khi toàn bộ bước thành công.
  - Nếu chạy lại cùng bộ mã, script sẽ dừng vì dữ liệu đã tồn tại.
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @MaSanPham BIGINT;
    DECLARE @MaCanBo BIGINT;
    DECLARE @MaCanBoThamDinh BIGINT;
    DECLARE @HanMucToiThieu DECIMAL(18,2);
    DECLARE @HanMucToiDa DECIMAL(18,2);
    DECLARE @KyHanToiThieu INT;
    DECLARE @KyHanToiDa INT;
    DECLARE @YeuCauTsdb BIT;

    SELECT TOP (1)
        @MaSanPham = ma_san_pham,
        @HanMucToiThieu = han_muc_toi_thieu,
        @HanMucToiDa = han_muc_toi_da,
        @KyHanToiThieu = ky_han_toi_thieu,
        @KyHanToiDa = ky_han_toi_da,
        @YeuCauTsdb = yeu_cau_tsdb
    FROM dbo.san_pham_vay
    WHERE trang_thai = N'HOAT_DONG'
    ORDER BY ma_san_pham;

    SELECT TOP (1)
        @MaCanBo = nd.ma_nguoi_dung
    FROM dbo.nguoi_dung nd
    INNER JOIN dbo.vai_tro vt ON vt.ma_vai_tro = nd.ma_vai_tro
    WHERE nd.trang_thai = N'HOAT_DONG'
      AND vt.ma_vai_tro_hien_thi = N'CREDIT_OFFICER'
    ORDER BY nd.ma_nguoi_dung;

    SELECT TOP (1)
        @MaCanBoThamDinh = nd.ma_nguoi_dung
    FROM dbo.nguoi_dung nd
    INNER JOIN dbo.vai_tro vt ON vt.ma_vai_tro = nd.ma_vai_tro
    WHERE nd.trang_thai = N'HOAT_DONG'
      AND vt.ma_vai_tro_hien_thi = N'APPRAISER'
    ORDER BY nd.ma_nguoi_dung;

    SET @MaCanBoThamDinh = ISNULL(@MaCanBoThamDinh, @MaCanBo);

    IF @MaSanPham IS NULL
        THROW 51000, N'Không tìm thấy sản phẩm vay đang hoạt động.', 1;

    IF @MaCanBo IS NULL
        THROW 51000, N'Không tìm thấy tài khoản CREDIT_OFFICER đang hoạt động.', 1;

    IF @MaCanBoThamDinh IS NULL
        THROW 51000, N'Không tìm thấy người dùng để lập thẩm định.', 1;

    IF @HanMucToiThieu IS NULL OR @KyHanToiThieu IS NULL OR @KyHanToiDa IS NULL
        THROW 51000, N'Sản phẩm vay đang hoạt động thiếu giới hạn số tiền hoặc kỳ hạn.', 1;

    DECLARE @Seed TABLE
    (
        RowNo INT PRIMARY KEY,
        HoTen NVARCHAR(255) NOT NULL,
        SoGiayTo NVARCHAR(50) NOT NULL,
        Email NVARCHAR(255) NOT NULL,
        MucDoRuiRo NVARCHAR(20) NOT NULL,
        AmountRatio DECIMAL(5,4) NOT NULL,
        TermRatio DECIMAL(5,4) NOT NULL,
        DiemRuiRo DECIMAL(5,2) NOT NULL,
        DTI DECIMAL(6,4) NOT NULL,
        ThuNhap DECIMAL(18,2) NOT NULL,
        ChiPhi DECIMAL(18,2) NOT NULL,
        LtvTarget DECIMAL(5,4) NOT NULL,
        LaQuaHan BIT NOT NULL
    );

    /* 01-24: không quá hạn; 25-36: quá hạn. */
    INSERT INTO @Seed
    (RowNo, HoTen, SoGiayTo, Email, MucDoRuiRo, AmountRatio, TermRatio, DiemRuiRo, DTI, ThuNhap, ChiPhi, LtvTarget, LaQuaHan)
    VALUES
    (1,  N'ML Mô phỏng 01', N'991000000001', N'mlsynthetic01@example.com', N'Thấp',       0.10, 0.15, 18, 0.22, 30000000,  4500000, 0.38, 0),
    (2,  N'ML Mô phỏng 02', N'991000000002', N'mlsynthetic02@example.com', N'Thấp',       0.14, 0.20, 22, 0.24, 32000000,  5200000, 0.40, 0),
    (3,  N'ML Mô phỏng 03', N'991000000003', N'mlsynthetic03@example.com', N'Thấp',       0.18, 0.25, 26, 0.26, 34000000,  6000000, 0.42, 0),
    (4,  N'ML Mô phỏng 04', N'991000000004', N'mlsynthetic04@example.com', N'Thấp',       0.22, 0.30, 30, 0.28, 36000000,  6800000, 0.44, 0),
    (5,  N'ML Mô phỏng 05', N'991000000005', N'mlsynthetic05@example.com', N'Thấp',       0.26, 0.35, 34, 0.30, 38000000,  7600000, 0.46, 0),
    (6,  N'ML Mô phỏng 06', N'991000000006', N'mlsynthetic06@example.com', N'Thấp',       0.30, 0.40, 38, 0.32, 40000000,  8400000, 0.48, 0),
    (7,  N'ML Mô phỏng 07', N'991000000007', N'mlsynthetic07@example.com', N'Trung bình', 0.34, 0.45, 42, 0.34, 42000000,  9800000, 0.50, 0),
    (8,  N'ML Mô phỏng 08', N'991000000008', N'mlsynthetic08@example.com', N'Trung bình', 0.38, 0.50, 46, 0.36, 45000000, 11000000, 0.52, 0),
    (9,  N'ML Mô phỏng 09', N'991000000009', N'mlsynthetic09@example.com', N'Trung bình', 0.42, 0.55, 50, 0.38, 48000000, 12500000, 0.54, 0),
    (10, N'ML Mô phỏng 10', N'991000000010', N'mlsynthetic10@example.com', N'Trung bình', 0.46, 0.60, 54, 0.40, 50000000, 14000000, 0.56, 0),
    (11, N'ML Mô phỏng 11', N'991000000011', N'mlsynthetic11@example.com', N'Trung bình', 0.50, 0.65, 58, 0.42, 52000000, 15500000, 0.58, 0),
    (12, N'ML Mô phỏng 12', N'991000000012', N'mlsynthetic12@example.com', N'Trung bình', 0.54, 0.70, 60, 0.44, 55000000, 17000000, 0.60, 0),
    (13, N'ML Mô phỏng 13', N'991000000013', N'mlsynthetic13@example.com', N'Trung bình', 0.58, 0.75, 62, 0.46, 58000000, 18500000, 0.62, 0),
    (14, N'ML Mô phỏng 14', N'991000000014', N'mlsynthetic14@example.com', N'Trung bình', 0.62, 0.80, 64, 0.48, 60000000, 20000000, 0.64, 0),
    (15, N'ML Mô phỏng 15', N'991000000015', N'mlsynthetic15@example.com', N'Trung bình', 0.66, 0.85, 65, 0.50, 62000000, 22000000, 0.66, 0),
    (16, N'ML Mô phỏng 16', N'991000000016', N'mlsynthetic16@example.com', N'Trung bình', 0.70, 0.90, 66, 0.52, 65000000, 24000000, 0.68, 0),
    (17, N'ML Mô phỏng 17', N'991000000017', N'mlsynthetic17@example.com', N'Trung bình', 0.74, 0.25, 60, 0.54, 68000000, 26000000, 0.70, 0),
    (18, N'ML Mô phỏng 18', N'991000000018', N'mlsynthetic18@example.com', N'Trung bình', 0.78, 0.35, 62, 0.56, 70000000, 28000000, 0.72, 0),
    (19, N'ML Mô phỏng 19', N'991000000019', N'mlsynthetic19@example.com', N'Trung bình', 0.20, 0.45, 35, 0.31, 43000000,  9000000, 0.45, 0),
    (20, N'ML Mô phỏng 20', N'991000000020', N'mlsynthetic20@example.com', N'Thấp',       0.32, 0.55, 40, 0.35, 47000000, 10500000, 0.50, 0),
    (21, N'ML Mô phỏng 21', N'991000000021', N'mlsynthetic21@example.com', N'Thấp',       0.44, 0.65, 45, 0.39, 51000000, 13000000, 0.55, 0),
    (22, N'ML Mô phỏng 22', N'991000000022', N'mlsynthetic22@example.com', N'Trung bình', 0.56, 0.75, 52, 0.43, 56000000, 16000000, 0.60, 0),
    (23, N'ML Mô phỏng 23', N'991000000023', N'mlsynthetic23@example.com', N'Trung bình', 0.68, 0.85, 58, 0.47, 61000000, 19500000, 0.65, 0),
    (24, N'ML Mô phỏng 24', N'991000000024', N'mlsynthetic24@example.com', N'Trung bình', 0.76, 0.95, 64, 0.52, 70000000, 26000000, 0.70, 0),

    (25, N'ML Mô phỏng 25', N'991000000025', N'mlsynthetic25@example.com', N'Cao',       0.48, 0.30, 72, 0.62, 42000000, 22000000, 0.76, 1),
    (26, N'ML Mô phỏng 26', N'991000000026', N'mlsynthetic26@example.com', N'Cao',       0.52, 0.35, 75, 0.65, 44000000, 24000000, 0.78, 1),
    (27, N'ML Mô phỏng 27', N'991000000027', N'mlsynthetic27@example.com', N'Cao',       0.56, 0.40, 78, 0.68, 46000000, 26000000, 0.80, 1),
    (28, N'ML Mô phỏng 28', N'991000000028', N'mlsynthetic28@example.com', N'Cao',       0.60, 0.45, 80, 0.70, 48000000, 28000000, 0.82, 1),
    (29, N'ML Mô phỏng 29', N'991000000029', N'mlsynthetic29@example.com', N'Cao',       0.64, 0.50, 82, 0.72, 50000000, 30000000, 0.84, 1),
    (30, N'ML Mô phỏng 30', N'991000000030', N'mlsynthetic30@example.com', N'Cao',       0.68, 0.55, 84, 0.74, 52000000, 32000000, 0.86, 1),
    (31, N'ML Mô phỏng 31', N'991000000031', N'mlsynthetic31@example.com', N'Cao',       0.72, 0.60, 86, 0.76, 54000000, 34000000, 0.88, 1),
    (32, N'ML Mô phỏng 32', N'991000000032', N'mlsynthetic32@example.com', N'Cao',       0.76, 0.65, 88, 0.78, 56000000, 36000000, 0.90, 1),
    (33, N'ML Mô phỏng 33', N'991000000033', N'mlsynthetic33@example.com', N'Cao',       0.80, 0.70, 90, 0.80, 58000000, 39000000, 0.92, 1),
    (34, N'ML Mô phỏng 34', N'991000000034', N'mlsynthetic34@example.com', N'Cao',       0.84, 0.75, 92, 0.82, 60000000, 42000000, 0.94, 1),
    (35, N'ML Mô phỏng 35', N'991000000035', N'mlsynthetic35@example.com', N'Cao',       0.88, 0.80, 94, 0.84, 62000000, 45000000, 0.96, 1),
    (36, N'ML Mô phỏng 36', N'991000000036', N'mlsynthetic36@example.com', N'Cao',       0.92, 0.85, 96, 0.86, 65000000, 48000000, 0.98, 1);

    IF EXISTS (
        SELECT 1
        FROM dbo.khach_hang kh
        INNER JOIN @Seed s ON s.SoGiayTo = kh.so_giay_to OR s.Email = kh.email
    )
        THROW 51000, N'Bộ dữ liệu mô phỏng ML đã tồn tại theo số giấy tờ hoặc email. Không chạy chèn lặp.', 1;

    DECLARE @Prepared TABLE
    (
        RowNo INT PRIMARY KEY,
        HoTen NVARCHAR(255) NOT NULL,
        SoGiayTo NVARCHAR(50) NOT NULL,
        Email NVARCHAR(255) NOT NULL,
        MucDoRuiRo NVARCHAR(20) NOT NULL,
        SoTien DECIMAL(18,2) NOT NULL,
        KyHan INT NOT NULL,
        DiemRuiRo DECIMAL(5,2) NOT NULL,
        DTI DECIMAL(6,4) NOT NULL,
        ThuNhap DECIMAL(18,2) NOT NULL,
        ChiPhi DECIMAL(18,2) NOT NULL,
        GiaTriTaiSan DECIMAL(18,2) NOT NULL,
        LTV DECIMAL(5,4) NOT NULL,
        LaQuaHan BIT NOT NULL
    );

    INSERT INTO @Prepared
    (RowNo, HoTen, SoGiayTo, Email, MucDoRuiRo, SoTien, KyHan, DiemRuiRo, DTI, ThuNhap, ChiPhi, GiaTriTaiSan, LTV, LaQuaHan)
    SELECT
        s.RowNo,
        s.HoTen,
        RIGHT(N'990000000000' + s.SoGiayTo, 12),
        s.Email,
        s.MucDoRuiRo,
        CAST(ROUND(
            CASE
                WHEN @HanMucToiDa IS NOT NULL AND @HanMucToiDa > @HanMucToiThieu
                    THEN @HanMucToiThieu + ((@HanMucToiDa - @HanMucToiThieu) * s.AmountRatio)
                ELSE @HanMucToiThieu + (500000000 * s.AmountRatio)
            END, 0
        ) AS DECIMAL(18,2)),
        CASE
            WHEN @KyHanToiThieu + ROUND((@KyHanToiDa - @KyHanToiThieu) * s.TermRatio, 0) < @KyHanToiThieu
                THEN @KyHanToiThieu
            WHEN @KyHanToiThieu + ROUND((@KyHanToiDa - @KyHanToiThieu) * s.TermRatio, 0) > @KyHanToiDa
                THEN @KyHanToiDa
            ELSE @KyHanToiThieu + ROUND((@KyHanToiDa - @KyHanToiThieu) * s.TermRatio, 0)
        END,
        s.DiemRuiRo,
        s.DTI,
        s.ThuNhap,
        s.ChiPhi,
        CAST(ROUND((
            CASE
                WHEN @HanMucToiDa IS NOT NULL AND @HanMucToiDa > @HanMucToiThieu
                    THEN @HanMucToiThieu + ((@HanMucToiDa - @HanMucToiThieu) * s.AmountRatio)
                ELSE @HanMucToiThieu + (500000000 * s.AmountRatio)
            END
        ) / s.LtvTarget, 0) AS DECIMAL(18,2)),
        s.LtvTarget,
        s.LaQuaHan
    FROM @Seed s;

    IF EXISTS (SELECT 1 FROM @Prepared WHERE SoTien <= 0 OR KyHan <= 0 OR LTV <= 0 OR LTV > 1)
        THROW 51000, N'Dữ liệu mô phỏng sau khi chuẩn hóa không hợp lệ.', 1;

    IF EXISTS (
        SELECT 1
        FROM @Prepared
        WHERE (@HanMucToiDa IS NOT NULL AND SoTien > @HanMucToiDa)
           OR SoTien < @HanMucToiThieu
           OR KyHan < @KyHanToiThieu
           OR KyHan > @KyHanToiDa
    )
        THROW 51000, N'Số tiền hoặc kỳ hạn mô phỏng không nằm trong giới hạn sản phẩm vay.', 1;

    INSERT INTO dbo.khach_hang
    (loai_khach_hang, ho_ten, so_giay_to, gioi_tinh, ngay_sinh, so_dien_thoai, email, dia_chi, nghe_nghiep, muc_do_rui_ro, ngay_tao, ngay_cap_nhat)
    SELECT
        N'CA_NHAN',
        HoTen,
        SoGiayTo,
        CASE WHEN RowNo % 2 = 0 THEN N'Nữ' ELSE N'Nam' END,
        DATEADD(YEAR, -(25 + (RowNo % 20)), CAST(GETDATE() AS DATE)),
        CONCAT(N'09', RIGHT(N'00000000' + CONVERT(NVARCHAR(8), 77000000 + RowNo), 8)),
        Email,
        N'Dữ liệu mô phỏng phục vụ kiểm thử ML',
        N'Dữ liệu mô phỏng ML',
        MucDoRuiRo,
        SYSDATETIME(),
        SYSDATETIME()
    FROM @Prepared;

    DECLARE @LoanSeed TABLE (RowNo INT PRIMARY KEY, MaHoSoHienThi NVARCHAR(30) NOT NULL);

    INSERT INTO @LoanSeed (RowNo, MaHoSoHienThi)
    SELECT RowNo, CONCAT(N'MLTRAIN', CONVERT(CHAR(8), GETDATE(), 112), RIGHT(N'000000' + CONVERT(NVARCHAR(10), RowNo), 6))
    FROM @Prepared;

    INSERT INTO dbo.ho_so_vay
    (ma_ho_so_hien_thi, ma_khach_hang, ma_san_pham, ma_can_bo, so_tien_de_nghi, ky_han_thang, muc_dich, trang_thai, ngay_tao, ngay_nop, ngay_cap_nhat)
    SELECT
        ls.MaHoSoHienThi,
        kh.ma_khach_hang,
        @MaSanPham,
        @MaCanBo,
        p.SoTien,
        p.KyHan,
        N'DỮ LIỆU MÔ PHỎNG ML - KHÔNG DÙNG NGHIỆP VỤ',
        N'CHO_PHE_DUYET',
        DATEADD(DAY, -90, SYSDATETIME()),
        DATEADD(DAY, -85, SYSDATETIME()),
        SYSDATETIME()
    FROM @Prepared p
    INNER JOIN @LoanSeed ls ON ls.RowNo = p.RowNo
    INNER JOIN dbo.khach_hang kh ON kh.so_giay_to = p.SoGiayTo;

    INSERT INTO dbo.tai_san_dam_bao
    (ma_ho_so, loai_tai_san, mo_ta, dia_chi_tai_san, gia_tri_uoc_tinh, ngay_dinh_gia, don_vi_dinh_gia, tinh_trang_phap_ly, so_chung_nhan_sh, ty_le_vay_gia_tri_ts, so_hop_dong_bh, ngay_het_han_bh, ngay_tao, ngay_cap_nhat)
    SELECT
        hs.ma_ho_so,
        N'Bất động sản',
        N'Tài sản mô phỏng phục vụ kiểm thử ML',
        N'Địa chỉ mô phỏng',
        p.GiaTriTaiSan,
        CAST(GETDATE() AS DATE),
        N'Đơn vị định giá mô phỏng',
        N'Sở hữu riêng',
        CONCAT(N'MLTRAIN-GCN-', p.RowNo, N'-', CONVERT(CHAR(8), GETDATE(), 112)),
        p.LTV,
        CONCAT(N'MLTRAIN-BH-', p.RowNo),
        DATEADD(YEAR, 1, CAST(GETDATE() AS DATE)),
        SYSDATETIME(),
        SYSDATETIME()
    FROM @Prepared p
    INNER JOIN @LoanSeed ls ON ls.RowNo = p.RowNo
    INNER JOIN dbo.ho_so_vay hs ON hs.ma_ho_so_hien_thi = ls.MaHoSoHienThi;

    INSERT INTO dbo.tham_dinh_tin_dung
    (ma_ho_so, ma_can_bo_tham_dinh, thu_nhap_xac_minh, chi_phi_hang_thang, ty_le_no_thu_nhap, diem_thu_nhap, diem_tai_san_bao_dam, diem_cic, ngay_tra_cuu_cic, diem_rui_ro, khuyen_nghi, ghi_chu, ngay_tham_dinh, ngay_cap_nhat)
    SELECT
        hs.ma_ho_so,
        @MaCanBoThamDinh,
        p.ThuNhap,
        p.ChiPhi,
        p.DTI,
        CASE WHEN p.LaQuaHan = 1 THEN 35 ELSE 82 END,
        CASE WHEN p.LaQuaHan = 1 THEN 35 ELSE 80 END,
        CASE WHEN p.LaQuaHan = 1 THEN 30 ELSE 85 END,
        CAST(GETDATE() AS DATE),
        p.DiemRuiRo,
        CASE WHEN p.LaQuaHan = 1 THEN N'DE_NGHI_TU_CHOI' ELSE N'DE_NGHI_DUYET' END,
        N'DỮ LIỆU MÔ PHỎNG ML - KHÔNG DÙNG NGHIỆP VỤ',
        DATEADD(DAY, -80, SYSDATETIME()),
        SYSDATETIME()
    FROM @Prepared p
    INNER JOIN @LoanSeed ls ON ls.RowNo = p.RowNo
    INNER JOIN dbo.ho_so_vay hs ON hs.ma_ho_so_hien_thi = ls.MaHoSoHienThi;

    INSERT INTO dbo.hop_dong_vay
    (so_hop_dong, ma_ho_so, tien_goc, lai_suat, ngay_bat_dau, ngay_dao_han, ngay_giai_ngan, tong_phai_tra, trang_thai, ghi_chu, ngay_tao, ngay_cap_nhat)
    SELECT
        CONCAT(N'MLTRAIN-HD-', p.RowNo, N'-', CONVERT(CHAR(8), GETDATE(), 112)),
        hs.ma_ho_so,
        p.SoTien,
        0.12,
        CASE WHEN p.LaQuaHan = 1 THEN DATEADD(DAY, -240, CAST(GETDATE() AS DATE)) ELSE DATEADD(DAY, -30, CAST(GETDATE() AS DATE)) END,
        CASE
            /* Dùng ngày cố định tương đối để script không phụ thuộc vào RowNo. */
            WHEN p.LaQuaHan = 1 THEN DATEADD(DAY, -60, DATEADD(DAY, -240, CAST(GETDATE() AS DATE)))
            ELSE DATEADD(MONTH, p.KyHan, CAST(GETDATE() AS DATE))
        END,
        CASE WHEN p.LaQuaHan = 1 THEN DATEADD(DAY, -235, SYSDATETIME()) ELSE DATEADD(DAY, -25, SYSDATETIME()) END,
        p.SoTien * 1.12,
        CASE WHEN p.LaQuaHan = 1 THEN N'QUA_HAN' ELSE N'HOAT_DONG' END,
        N'DỮ LIỆU MÔ PHỎNG ML - KHÔNG DÙNG NGHIỆP VỤ',
        SYSDATETIME(),
        SYSDATETIME()
    FROM @Prepared p
    INNER JOIN @LoanSeed ls ON ls.RowNo = p.RowNo
    INNER JOIN dbo.ho_so_vay hs ON hs.ma_ho_so_hien_thi = ls.MaHoSoHienThi;

    COMMIT TRANSACTION;

    SELECT
        hd.trang_thai,
        COUNT(*) AS SoLuong
    FROM dbo.hop_dong_vay hd
    WHERE hd.ghi_chu = N'DỮ LIỆU MÔ PHỎNG ML - KHÔNG DÙNG NGHIỆP VỤ'
      AND hd.so_hop_dong LIKE N'MLTRAIN-HD-%'
    GROUP BY hd.trang_thai
    ORDER BY hd.trang_thai;

    SELECT
        COUNT(*) AS TongMau,
        SUM(CASE WHEN hd.trang_thai IN (N'QUA_HAN', N'QUA_HAN_30', N'QUA_HAN_60') THEN 1 ELSE 0 END) AS MauQuaHan,
        SUM(CASE WHEN hd.trang_thai NOT IN (N'QUA_HAN', N'QUA_HAN_30', N'QUA_HAN_60') THEN 1 ELSE 0 END) AS MauKhongQuaHan
    FROM dbo.hop_dong_vay hd
    WHERE hd.ghi_chu = N'DỮ LIỆU MÔ PHỎNG ML - KHÔNG DÙNG NGHIỆP VỤ'
      AND hd.so_hop_dong LIKE N'MLTRAIN-HD-%';

    SELECT
        hs.ma_ho_so_hien_thi,
        hd.trang_thai,
        hs.so_tien_de_nghi,
        hs.ky_han_thang,
        td.diem_rui_ro,
        td.ty_le_no_thu_nhap,
        ts.gia_tri_uoc_tinh,
        ts.ty_le_vay_gia_tri_ts
    FROM dbo.ho_so_vay hs
    INNER JOIN dbo.hop_dong_vay hd ON hd.ma_ho_so = hs.ma_ho_so
    LEFT JOIN dbo.tham_dinh_tin_dung td ON td.ma_ho_so = hs.ma_ho_so
    LEFT JOIN dbo.tai_san_dam_bao ts ON ts.ma_ho_so = hs.ma_ho_so
    WHERE hd.ghi_chu = N'DỮ LIỆU MÔ PHỎNG ML - KHÔNG DÙNG NGHIỆP VỤ'
      AND hd.so_hop_dong LIKE N'MLTRAIN-HD-%'
    ORDER BY hs.ma_ho_so_hien_thi;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
