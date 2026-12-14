import React, { useState, useEffect } from 'react';
import { useAuth } from '../../services/authContext';
import { X, Lock, Mail, AlertCircle, LogIn, UserPlus, User, Phone, CheckCircle2 } from 'lucide-react';

export type AuthModalMode = 'owner' | 'register' | 'staff';

interface Props {
  isOpen: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
  onSuccess: () => void;
}

export const LoginModal: React.FC<Props> = ({
  isOpen,
  initialMode = 'owner',
  onClose,
  onSuccess
}) => {
  const { login, loginAsStaff, registerOwner, isSupabaseMode } = useAuth();
  const [loginMode, setLoginMode] = useState<AuthModalMode>(initialMode);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLoginMode(initialMode);
      setError(null);
      setSuccessInfo(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessInfo(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }

    if (loginMode === 'register') {
      if (name.trim().length < 2) {
        setError('يرجى إدخال اسمك الكامل (حرفان على الأقل)');
        return;
      }
      if (password.length < 8) {
        setError('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل لحماية متجرك');
        return;
      }
      if (password !== confirmPassword) {
        setError('كلمتا المرور غير متطابقتين');
        return;
      }

      setIsSubmitting(true);
      const res = await registerOwner({
        name: name.trim(),
        email: cleanEmail,
        password,
        phone: phone.trim() || undefined
      });
      setIsSubmitting(false);

      if (!res.success) {
        setError(res.error || 'تعذر إنشاء الحساب، يرجى المحاولة مجدداً');
        return;
      }

      if (res.needsEmailConfirmation) {
        setSuccessInfo(
          'تم إنشاء حسابك بنجاح! يرجى فتح بريدك الإلكتروني والضغط على رابط التفعيل، ثم العودة لتسجيل الدخول وإعداد متجرك.'
        );
        setPassword('');
        setConfirmPassword('');
        setLoginMode('owner');
        return;
      }

      onSuccess();
      onClose();
      return;
    }

    if ((loginMode === 'staff' || isSupabaseMode) && password.length < 6) {
      setError('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل');
      return;
    }

    setIsSubmitting(true);
    const res =
      loginMode === 'staff'
        ? await loginAsStaff(cleanEmail, password)
        : await login(cleanEmail, password);
    setIsSubmitting(false);

    if (res.success) {
      onSuccess();
      onClose();
    } else {
      setError(res.error || 'فشل تسجيل الدخول، يرجى التحقق من البيانات المدخلة');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto">
      <div
        className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 text-right"
        dir="rtl"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute left-6 top-6 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            {loginMode === 'register' ? (
              <UserPlus className="w-5 h-5" />
            ) : (
              <LogIn className="w-5 h-5" />
            )}
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              {loginMode === 'register'
                ? 'إنشاء حساب تاجر جديد'
                : loginMode === 'staff'
                ? 'دخول عضو الفريق'
                : 'تسجيل دخول مالك المتجر'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {loginMode === 'register'
                ? 'ابدأ متجرك الإلكتروني مجاناً مع تجربة 14 يوماً'
                : loginMode === 'staff'
                ? 'دخول بصلاحيات موظف التأكيد أو إدارة المنتجات'
                : 'ادخل لإدارة صفحات الهبوط والطلبات'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-4 text-xs">
          <button
            type="button"
            onClick={() => {
              setLoginMode('owner');
              setError(null);
            }}
            className={`py-2 px-2 rounded-md font-semibold transition-colors cursor-pointer ${
              loginMode === 'owner'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            دخول التاجر
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('register');
              setError(null);
              setSuccessInfo(null);
            }}
            className={`py-2 px-2 rounded-md font-semibold transition-colors cursor-pointer ${
              loginMode === 'register'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            حساب جديد
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('staff');
              setError(null);
            }}
            className={`py-2 px-2 rounded-md font-semibold transition-colors cursor-pointer ${
              loginMode === 'staff'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            موظف
          </button>
        </div>

        {successInfo && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs flex items-start gap-2 leading-relaxed">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successInfo}</span>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {loginMode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الاسم الكامل <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="أحمد بن علي"
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  رقم الهاتف (اختياري)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    dir="ltr"
                    maxLength={20}
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="0550 12 34 56"
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              البريد الإلكتروني <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={loginMode === 'staff' ? 'agent@myshop.dz' : 'owner@myshop.dz'}
                className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              كلمة المرور <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required={loginMode !== 'owner' || isSupabaseMode}
                minLength={loginMode === 'register' ? 8 : 6}
                dir="ltr"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={loginMode === 'register' ? '8 أحرف على الأقل' : '••••••••'}
                className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {loginMode === 'register' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                تأكيد كلمة المرور <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={8}
                  dir="ltr"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="أعد إدخال كلمة المرور"
                  className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60 mt-2 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>{loginMode === 'register' ? 'جارٍ إنشاء الحساب...' : 'جارٍ التحقق...'}</span>
              </>
            ) : (
              <span>
                {loginMode === 'register'
                  ? 'إنشاء حساب وبدء التجربة المجانية'
                  : loginMode === 'staff'
                  ? 'دخول بحساب الموظف'
                  : 'دخول إلى لوحة المتجر'}
              </span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};


