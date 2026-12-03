import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, User, ShieldCheck, Landmark } from 'lucide-react';
import { authApi, LoginRequest } from '../../../api/auth.api';
import { useAuthStore } from '../../../stores/auth.store';
import Button from '../../../components/common/Button';
import Input from '../../../components/common/Input';

const Login = () => {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const [formData, setFormData] = useState<LoginRequest>({
    tenDangNhap: '',
    matKhau: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authApi.login(formData);
      setAuth(response.data.user, response.data.token, response.data.refreshToken);
      navigate('/');
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      setError(error.response?.data?.message || 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-paper">
      {/* Brand panel */}
      <div className="hidden w-[46%] flex-col justify-between bg-ink p-10 text-white lg:flex xl:p-14">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center bg-jade-600 text-lg font-bold">Q</span>
          <div>
            <strong className="block text-sm tracking-tight">QLTD Bank</strong>
            <span className="block text-[11px] font-medium text-slate-500">Credit operations</span>
          </div>
        </div>

        <div className="max-w-md">
          <p className="flex items-center gap-2 text-sm font-medium text-jade-400">
            <Landmark size={14} /> Không gian vận hành tín dụng
          </p>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-[-0.03em] xl:text-5xl">
            Một quyết định tốt bắt đầu từ một hệ thống rõ ràng.
          </h1>
          <p className="mt-6 max-w-sm text-sm leading-7 text-slate-400">
            Kết nối dữ liệu, con người và quy trình trong một trải nghiệm được thiết kế cho những công việc quan trọng.
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs text-slate-500">
          <span className="flex items-center gap-2"><ShieldCheck size={14} /> Bảo mật theo vai trò</span>
          <span>Phiên bản 1.0.0</span>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-sm">
          <button type="button" onClick={() => navigate('/')} className="mb-8 flex items-center gap-3 text-left lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center bg-jade-600 text-lg font-bold text-white">Q</span>
            <span>
              <strong className="block text-sm text-slate-900">QLTD Bank</strong>
              <span className="block text-[11px] font-medium text-slate-500">Credit operations</span>
            </span>
          </button>

          <div className="mb-7">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-950">Chào mừng trở lại</h1>
            <p className="mt-2 text-[13px] leading-6 text-slate-500">
              Đăng nhập để tiếp tục công việc trong không gian phù hợp với vai trò của bạn.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-[13px] text-[#8f1d14]" role="alert">
                {error}
              </div>
            )}

            <Input
              label="Tên đăng nhập"
              placeholder="Nhập tên đăng nhập"
              value={formData.tenDangNhap}
              onChange={(e) => setFormData({ ...formData, tenDangNhap: e.target.value })}
              leftIcon={<User size={16} />}
              required
              autoFocus
            />

            <div className="relative">
              <Input
                label="Mật khẩu"
                type={showPassword ? 'text' : 'password'}
                placeholder="Nhập mật khẩu"
                value={formData.matKhau}
                onChange={(e) => setFormData({ ...formData, matKhau: e.target.value })}
                leftIcon={<Lock size={16} />}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-[34px] text-slate-400 transition-colors hover:text-slate-600"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <Button type="submit" variant="secondary" className="w-full" loading={loading}>
              Đăng nhập
            </Button>
          </form>

          <p className="mt-6 flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck size={13} className="text-jade-600" /> Phiên làm việc được bảo vệ
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
