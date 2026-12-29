/**
 * The email door: sign up, sign in, confirm the address, and the way back from a
 * forgotten password.
 *
 * The password is the point of this screen, not the account: a family member who
 * forgets it months later has to be able to fix that alone, from the sign-in
 * screen, without asking anyone. Everything else on these screens is one field
 * and one button, and the code-and-recovery door stays open beside them.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { useFamily } from '../../lib/family/store';
import {
  canAuthenticate,
  confirmEmail,
  requestPasswordReset,
  resetPassword,
  resendVerification,
  signInWithEmail,
  signUpWithEmail,
} from '../../lib/family/ops';
import { refusalText } from './FamilyPage';

const inputClass =
  'w-full rounded-[var(--radius-md)] border border-line bg-surface px-3 py-3 text-[var(--text-base)] outline-none focus:border-accent';

const buttonClass =
  'w-full rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] font-semibold text-white disabled:opacity-60';

function Field(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  hint?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'email';
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[var(--text-sm)] font-semibold">{props.label}</span>
      <input
        className={inputClass}
        type={props.type ?? 'text'}
        value={props.value}
        inputMode={props.inputMode}
        autoComplete={props.autoComplete}
        dir={props.type === 'email' || props.inputMode === 'email' ? 'ltr' : undefined}
        onChange={(e) => props.onChange(e.target.value)}
      />
      {props.hint ? <span className="block text-[var(--text-xs)] text-muted">{props.hint}</span> : null}
    </label>
  );
}

const note = (code: string, fallback: string): string => (code === 'offline' ? 'محتاج نت للخطوة دي.' : refusalText(code) || fallback);

/* --------------------------------- sign up --------------------------------- */

export function SignUpPage() {
  const navigate = useNavigate();
  const account = useFamily((s) => s.account);
  const authLost = useFamily((s) => s.authLost);
  const [name, setName] = useState(account?.name ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ recovery: string; mail: string } | null>(null);

  /**
   * Only an account that was already on this phone when the form opened bounces
   * a new sign-up. Asking «is there an account now?» was wrong twice: a dead
   * account made the form unreachable, and the account this form just created
   * bounced the person past the recovery code before they could read it.
   */
  const hadAccount = useRef(Boolean(account && canAuthenticate(account)));
  useEffect(() => {
    if (hadAccount.current && !authLost) navigate('/family', { replace: true });
  }, [authLost, navigate]);

  const submit = async () => {
    setError('');
    if (!name.trim()) return setError('اكتب اسمك — ده اللي أهلك هيشوفوه.');
    if (!email.includes('@')) return setError('اكتب إيميل صحيح.');
    if (password.length < 8) return setError('كلمة السر 8 حروف على الأقل.');
    setBusy(true);
    const res = await signUpWithEmail(name, email, password);
    setBusy(false);
    if (!res.ok) return setError(note(res.code, 'مش عارفين نعمل الحساب دلوقتي.'));
    setDone({ recovery: res.data.recoveryCode, mail: res.data.mail });
  };

  if (done) {
    return (
      <div className="space-y-3 pb-6">
        <PageHeader title="رمز الاستعادة" subtitle="بيظهر مرة واحدة، وبعد كده مفيش" to="/family" />
        <Card>
          <p className="text-[var(--text-sm)] leading-relaxed text-muted">
            ده الباب التاني لحسابك لو الإيميل مش في إيدك يوم من الأيام. صوّره أو اكتبه في مكان أمين.
          </p>
          <p className="mt-3 select-all rounded-[var(--radius-md)] border border-line bg-surface-2 py-3 text-center text-[var(--text-lg)] font-bold tracking-[0.18em]">
            {done.recovery}
          </p>
          <p className="mt-3 text-[var(--text-sm)] text-muted">
            {done.mail === 'sent'
              ? 'بعتنا رسالة تأكيد على إيميلك. افتحها واضغط الرابط عشان الحساب يتأكد.'
              : 'الحساب اتعمل، بس الرسالة ماقدرتش تخرج دلوقتي. جرّب تبعتها تاني من شاشة الحساب.'}
          </p>
          <button className={buttonClass + ' mt-3'} onClick={() => navigate('/family')}>
            تمام
          </button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-6">
      <PageHeader title="حساب جديد" subtitle="إيميل وكلمة سر، وبس" to="/family" />
      <Card className="space-y-3">
        <Field label="الاسم اللي هيظهر لأهلك" value={name} onChange={setName} autoComplete="name" />
        <Field
          label="الإيميل"
          value={email}
          onChange={setEmail}
          type="email"
          inputMode="email"
          autoComplete="email"
          hint="هنبعت عليه رسالة تأكيد. مش بنستخدمه في أي حاجة تانية."
        />
        <Field
          label="كلمة السر"
          value={password}
          onChange={setPassword}
          type="password"
          autoComplete="new-password"
          hint="8 حروف على الأقل. لو نسيتها، فيه رابط بيرجّعك من شاشة الدخول."
        />
        {error ? <p className="text-[var(--text-sm)] text-danger">{error}</p> : null}
        <button className={buttonClass} disabled={busy} onClick={submit}>
          {busy ? 'بنجهّز الحساب…' : 'أنشئ حسابي'}
        </button>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-sm)]">
          <Link to="/family/signin" className="flex min-h-[44px] items-center text-accent underline">
            عندي حساب — سجّل دخول
          </Link>
          <Link to="/family/account?mode=create" className="flex min-h-[44px] items-center text-muted underline">
            من غير إيميل
          </Link>
        </div>
      </Card>
    </div>
  );
}

/* --------------------------------- sign in --------------------------------- */

export function SignInPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (!email.includes('@') || !password) return setError('اكتب الإيميل وكلمة السر.');
    setBusy(true);
    const res = await signInWithEmail(email, password);
    setBusy(false);
    if (!res.ok) {
      return setError(
        res.code === 'unauthorized' || res.code === 'bad_credentials'
          ? 'الإيميل أو كلمة السر مش مظبوطين.'
          : note(res.code, 'مش عارفين ندخّلك دلوقتي.'),
      );
    }
    navigate('/family', { replace: true });
  };

  return (
    <div className="space-y-3 pb-6">
      <PageHeader title="تسجيل الدخول" subtitle="حسابك على أي موبايل" to="/family" />
      <Card className="space-y-3">
        <Field label="الإيميل" value={email} onChange={setEmail} type="email" inputMode="email" autoComplete="email" />
        <Field label="كلمة السر" value={password} onChange={setPassword} type="password" autoComplete="current-password" />
        {error ? <p className="text-[var(--text-sm)] text-danger">{error}</p> : null}
        <button className={buttonClass} disabled={busy} onClick={submit}>
          {busy ? 'بندخّلك…' : 'دخول'}
        </button>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-sm)]">
          <Link to="/family/reset" className="flex min-h-[44px] items-center text-accent underline">
            نسيت كلمة السر؟
          </Link>
          <Link to="/family/signup" className="flex min-h-[44px] items-center text-muted underline">
            حساب جديد
          </Link>
        </div>
        <Link
          to="/family/account?mode=restore"
          className="flex min-h-[44px] items-center text-[var(--text-sm)] text-muted underline"
        >
          معايا كود ورمز استعادة بدل الإيميل
        </Link>
      </Card>
    </div>
  );
}

/* --------------------------- the mailed confirm link --------------------------- */

export function VerifyPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('t') ?? '';
  const [state, setState] = useState<'working' | 'done' | 'failed'>('working');
  const asked = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!token) return setState('failed');
      if (asked.current) return;
      asked.current = true;
      const res = await confirmEmail(token);
      if (alive) setState(res.ok ? 'done' : 'failed');
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  return (
    <div className="space-y-3 pb-6">
      <PageHeader title="تأكيد الإيميل" subtitle="خطوة واحدة" to="/family" />
      <Card className="space-y-3 text-center">
        {state === 'working' ? <p className="text-[var(--text-sm)] text-muted">بنتأكد من الرابط…</p> : null}
        {state === 'done' ? (
          <>
            <p className="text-[var(--text-base)] font-semibold text-accent">إيميلك اتأكد ✓</p>
            <p className="text-[var(--text-sm)] text-muted">لو نسيت كلمة السر بعد كده، الرابط هيوصلك على الإيميل ده.</p>
          </>
        ) : null}
        {state === 'failed' ? (
          <>
            <p className="text-[var(--text-base)] font-semibold text-danger">الرابط مش صالح</p>
            <p className="text-[var(--text-sm)] text-muted">الرابط بيفتح مرة واحدة، وصلاحيته 24 ساعة. اطلب رسالة جديدة.</p>
          </>
        ) : null}
        <button className={buttonClass} onClick={() => navigate('/family')}>
          رجوع لبيتنا
        </button>
      </Card>
    </div>
  );
}

/* ------------------------------- forgot password ------------------------------- */

export function ResetPage() {
  const [params] = useSearchParams();
  const token = params.get('t') ?? '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [changed, setChanged] = useState(false);
  const account = useFamily((s) => s.account);

  const askForLink = async () => {
    setError('');
    if (!email.includes('@')) return setError('اكتب الإيميل اللي عملت بيه الحساب.');
    setBusy(true);
    const res = await requestPasswordReset(email);
    setBusy(false);
    if (!res.ok) return setError(note(res.code, 'مش عارفين نبعت الرسالة دلوقتي.'));
    setSent(true);
  };

  const setNewPassword = async () => {
    setError('');
    if (password.length < 8) return setError('كلمة السر 8 حروف على الأقل.');
    setBusy(true);
    const res = await resetPassword(token, password);
    setBusy(false);
    if (!res.ok) return setError(note(res.code, 'الرابط مش صالح. اطلب واحد جديد.'));
    setChanged(true);
  };

  if (changed) {
    return (
      <div className="space-y-3 pb-6">
        <PageHeader title="كلمة السر اتغيّرت" subtitle="الأجهزة القديمة خرجت" to="/family" />
        <Card className="space-y-3">
          <p className="text-[var(--text-sm)] leading-relaxed text-muted">
            كلمة السر الجديدة شغالة، وكل موبايل كان داخل بحسابك خرج. ادخل من جديد من أي موبايل.
          </p>
          <button className={buttonClass} onClick={() => window.location.assign('#/family')}>
            تمام
          </button>
        </Card>
      </div>
    );
  }

  if (token) {
    return (
      <div className="space-y-3 pb-6">
        <PageHeader title="كلمة سر جديدة" subtitle="الرابط صالح 30 دقيقة" to="/family" />
        <Card className="space-y-3">
          <Field
            label="كلمة السر الجديدة"
            value={password}
            onChange={setPassword}
            type="password"
            autoComplete="new-password"
            hint="8 حروف على الأقل."
          />
          {error ? <p className="text-[var(--text-sm)] text-danger">{error}</p> : null}
          <button className={buttonClass} disabled={busy} onClick={setNewPassword}>
            {busy ? 'بنحفظ…' : 'احفظ كلمة السر'}
          </button>
          <p className="text-[var(--text-xs)] text-muted">لو غيّرت كلمة السر، كل الأجهزة اللي داخلة بتخرج وتدخل بالجديدة.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-6">
      <PageHeader title="نسيت كلمة السر" subtitle="هنبعتلك رابط على إيميلك" to="/family/signin" />
      <Card className="space-y-3">
        {sent ? (
          <>
            <p className="text-[var(--text-base)] font-semibold text-accent">شوف إيميلك</p>
            <p className="text-[var(--text-sm)] leading-relaxed text-muted">
              لو الإيميل ده عليه حساب، هتلاقي رسالة فيها رابط لتغيير كلمة السر. الرابط صالح 30 دقيقة
              وبيفتح مرة واحدة.
            </p>
            <button className={buttonClass} onClick={() => setSent(false)}>
              ابعت تاني
            </button>
          </>
        ) : (
          <>
            <Field
              label="الإيميل"
              value={email}
              onChange={setEmail}
              type="email"
              inputMode="email"
              autoComplete="email"
            />
            {error ? <p className="text-[var(--text-sm)] text-danger">{error}</p> : null}
            <button className={buttonClass} disabled={busy} onClick={askForLink}>
              {busy ? 'بنبعت…' : 'ابعتلي رابط'}
            </button>
          </>
        )}
        {account?.email && !account.verified ? (
          <button
            className="text-[var(--text-sm)] text-muted underline"
            onClick={async () => {
              await resendVerification();
            }}
          >
            ابعت رسالة تأكيد الإيميل تاني
          </button>
        ) : null}
      </Card>
    </div>
  );
}
