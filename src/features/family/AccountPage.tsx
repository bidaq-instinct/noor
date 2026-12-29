/**
 * The account: one field, one button, and a recovery code shown once.
 *
 * There is no email, no password and no phone number. What the account is for
 * is one thing only — linking to family — and the app is fully usable without
 * ever making one.
 */
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Icon } from '../../components/ui/Icon';
import { useFamily } from '../../lib/family/store';
import { createAccount, restoreAccount } from '../../lib/family/ops';
import { codeIsValid, formatCodeInput } from '../../lib/family/codes';
import { refusalText } from './FamilyPage';

type Mode = 'create' | 'restore' | 'recovery';

/** The same shape as the code, so the box does not change size when it is shown. */
const maskCode = (code: string): string => code.replace(/[^-]/g, '•');

export function AccountPage() {
  const navigate = useNavigate();
  const account = useFamily((s) => s.account);
  const [params] = useSearchParams();
  const wanted = params.get('mode');
  const [mode, setMode] = useState<Mode>(
    account ? 'recovery' : wanted === 'restore' ? 'restore' : 'create',
  );
  const [name, setName] = useState(account?.name ?? '');
  const [code, setCode] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  /** the code is readable only when asked for: a shoulder is cheaper to block than a password */
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submitCreate = async () => {
    setError('');
    if (!name.trim()) {
      setError('اكتب اسمك الأول — ده اللي أهلك هيشوفوه.');
      return;
    }
    setBusy(true);
    const res = await createAccount(name);
    setBusy(false);
    if (!res.ok) {
      setError(res.code === 'offline' ? 'محتاج نت عشان الحساب يتعمل أول مرة.' : refusalText(res.code));
      return;
    }
    setRecoveryCode(res.data.recoveryCode);
    setMode('recovery');
  };

  const submitRestore = async () => {
    setError('');
    if (!codeIsValid(code)) {
      setError('الكود 10 حروف وأرقام، زي 3H8X-2KQ7.');
      return;
    }
    if (recoveryInput.trim().length < 8) {
      setError('اكتب رمز الاستعادة كامل.');
      return;
    }
    setBusy(true);
    const res = await restoreAccount(code, recoveryInput);
    setBusy(false);
    if (!res.ok) {
      setError(res.code === 'offline' ? 'محتاج نت عشان الحساب يرجع.' : refusalText(res.code));
      return;
    }
    navigate('/family');
  };

  if (mode === 'recovery') {
    const hasCode = recoveryCode.trim().length > 0;
    return (
      <div className="space-y-3 pb-6">
        <PageHeader title="رمز الاستعادة" subtitle="بيظهر مرة واحدة، وبعد كده مفيش" to="/family" />
        {hasCode ? (
          <Card>
            <p className="text-[var(--text-sm)] leading-relaxed text-muted">
              لو غيّرت الموبايل، الرمز ده هو اللي بيرجّع حسابك وكل اللي متربط بيك. صوّره أو اكتبه في
              مكان أمين.
            </p>
            <div className="mt-3 flex items-stretch gap-2">
              <p
                data-testid="recovery-code"
                className="min-w-0 flex-1 select-all rounded-[var(--radius-md)] border border-line bg-surface-2 py-3 text-center text-[var(--text-lg)] font-bold tracking-[0.18em]"
              >
                {revealed ? recoveryCode : maskCode(recoveryCode)}
              </p>
              <button
                type="button"
                aria-pressed={revealed}
                onClick={() => setRevealed((on) => !on)}
                className="shrink-0 rounded-[var(--radius-md)] border border-line px-3 text-[var(--text-sm)] font-semibold active:bg-surface-2"
              >
                {revealed ? 'إخفاء' : 'إظهار'}
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => void navigator.clipboard?.writeText(recoveryCode)}
                className="flex-1 rounded-[var(--radius-md)] border border-line py-2.5 text-[var(--text-sm)] font-semibold active:bg-surface-2"
              >
                انسخ
              </button>
              <button
                type="button"
                onClick={() => {
                  useFamily.getState().patchAccount({ recoveryShown: true });
                  navigate('/family');
                }}
                className="flex-1 rounded-[var(--radius-md)] bg-accent py-2.5 text-[var(--text-sm)] font-semibold text-white active:opacity-90"
              >
                حفظته
              </button>
            </div>
          </Card>
        ) : (
          <Card>
            {/* no code on this phone: dots here would say the app is hiding one it has */}
            <p className="text-[var(--text-sm)] font-semibold">الرمز مش محفوظ على الموبايل ده</p>
            <p className="mt-1.5 text-[var(--text-sm)] leading-relaxed text-muted">
              رمز الاستعادة بيظهر مرة واحدة، وقت ما الحساب بيتعمل — والتطبيق مش بيحتفظ بيه. لو
              كتبته ساعتها فهو في مكانك الأمين. الحساب نفسه شغال عادي، والأفراد اللي متربطين بيك
              زي ما هما.
            </p>
            <button
              type="button"
              onClick={() => navigate('/family')}
              className="mt-3 w-full rounded-[var(--radius-md)] border border-line py-2.5 text-[var(--text-sm)] font-semibold active:bg-surface-2"
            >
              تمام
            </button>
          </Card>
        )}
        <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
          التطبيق مش بيحتفظ بالرمز ده، والسيرفر شايف هاشه بس. لو ضاع الرمز والموبايل، الحساب بيروح
          والربط بيتبني من الأول.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-6">
      <PageHeader
        title={mode === 'create' ? 'حسابك في نور' : 'رجّع حسابك'}
        subtitle={mode === 'create' ? 'محتاج نت أول مرة بس' : 'بالكود ورمز الاستعادة'}
        to="/family"
      />

      {mode === 'create' ? (
        <>
          <Card>
            <p className="text-[var(--text-base)] font-semibold">حساب واحد، لحاجة واحدة</p>
            <p className="mt-1.5 text-[var(--text-sm)] leading-relaxed text-muted">
              الحساب بيفتح حاجة واحدة بس: إنك تربط أهلك. المواقيت والأذكار والمصحف والختمة شغالين على
              الموبايل من غير حساب ومن غير نت.
            </p>
          </Card>

          <label className="block px-1 text-[var(--text-sm)] font-semibold" htmlFor="family-name">
            الاسم اللي هيظهر لأهلك
          </label>
          <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-line bg-card px-3">
            <Icon name="users" size={16} />
            <input
              id="family-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              placeholder="محمد صابر"
              className="w-full bg-transparent py-3 text-[var(--text-base)] outline-none"
            />
          </div>

          <p className="flex items-start gap-1.5 px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
            <Icon name="lock" size={13} />
            مش محتاج إيميل ولا باسورد ولا رقم. حسابك مربوط بالموبايل ده، وبيتعمل في ثانية.
          </p>

          {error ? <p className="px-1 text-[var(--text-xs)] text-danger">{error}</p> : null}

          <button
            type="button"
            onClick={() => void submitCreate()}
            disabled={busy}
            className="w-full rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] font-semibold text-white active:opacity-90 disabled:opacity-60"
          >
            {busy ? 'بيتعمل…' : 'أنشئ حسابي'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('restore');
              setError('');
            }}
            className="w-full rounded-[var(--radius-md)] border border-line bg-card py-3 text-[var(--text-sm)] font-semibold active:bg-surface-2"
          >
            عندي حساب على موبايل تاني
          </button>

          <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
            هيظهرلك رمز استعادة بعد كده — احفظه لو غيّرت الموبايل. الربط محتاج نت، باقي نور لأ.
          </p>
        </>
      ) : (
        <>
          <label className="block px-1 text-[var(--text-sm)] font-semibold" htmlFor="restore-code">
            كودك
          </label>
          <input
            id="restore-code"
            value={code}
            onChange={(e) => setCode(formatCodeInput(e.target.value))}
            placeholder="3H8X-2KQ7"
            dir="ltr"
            className="w-full rounded-[var(--radius-md)] border border-line bg-card px-3 py-3 text-center text-[var(--text-lg)] font-bold tracking-[0.12em] outline-none"
          />
          <label className="block px-1 text-[var(--text-sm)] font-semibold" htmlFor="restore-recovery">
            رمز الاستعادة
          </label>
          <input
            id="restore-recovery"
            value={recoveryInput}
            onChange={(e) => setRecoveryInput(e.target.value.toUpperCase())}
            placeholder="XXXX-XXXX-XXXX"
            dir="ltr"
            className="w-full rounded-[var(--radius-md)] border border-line bg-card px-3 py-3 text-center text-[var(--text-base)] font-semibold tracking-[0.14em] outline-none"
          />

          {error ? <p className="px-1 text-[var(--text-xs)] text-danger">{error}</p> : null}

          <button
            type="button"
            onClick={() => void submitRestore()}
            disabled={busy}
            className="w-full rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] font-semibold text-white active:opacity-90 disabled:opacity-60"
          >
            {busy ? 'بيرجع…' : 'رجّع حسابي'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('create');
              setError('');
            }}
            className="w-full rounded-[var(--radius-md)] border border-line bg-card py-3 text-[var(--text-sm)] font-semibold active:bg-surface-2"
          >
            مفيش عندي حساب — اعمل واحد جديد
          </button>

          <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
            الرجوع بيمسح سر الموبايل القديم، فالموبايل القديم بيقف عن الربط وبيحتاج رمز الاستعادة تاني.
          </p>
        </>
      )}
    </div>
  );
}
