/**
 * أضف فرد من العيلة: pick who they are, then their code.
 *
 * The QR is shown on the other phone's camera, so this screen only has to take
 * a code — and a request is all it sends. Nothing is shared until they accept.
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, SectionTitle } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Icon } from '../../components/ui/Icon';
import { RELATIONS, type Relation } from '../../lib/family/types';
import { codeIsValid, formatCodeInput } from '../../lib/family/codes';
import { requestLink } from '../../lib/family/ops';
import { useFamily } from '../../lib/family/store';
import { refusalText } from './FamilyPage';

export function AddPersonPage() {
  const navigate = useNavigate();
  const account = useFamily((s) => s.account);
  const [relation, setRelation] = useState<Relation>('brother');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (!codeIsValid(code)) {
      setError('الكود 10 حروف وأرقام، زي 3H8X-2KQ7.');
      return;
    }
    setBusy(true);
    const res = await requestLink(code, relation);
    setBusy(false);
    if (!res.ok) {
      setError(refusalText(res.code));
      return;
    }
    navigate('/family');
  };

  if (!account) {
    return (
      <div className="space-y-3 pb-6">
        <PageHeader title="أضف فرد من العيلة" to="/family" />
        <Card>
          <p className="text-[var(--text-sm)] text-muted">محتاج حساب الأول — بيدقيقة واحدة.</p>
          <Link
            to="/family/account"
            className="mt-3 block rounded-[var(--radius-md)] bg-accent py-2.5 text-center text-[var(--text-sm)] font-semibold text-white"
          >
            اعمل حسابي
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-6">
      <PageHeader title="أضف فرد من العيلة" subtitle="بالكود أو بالـ QR — والربط بيتم بموافقته" to="/family" />

      <SectionTitle>مين اللي بتضيفه؟</SectionTitle>
      <div className="flex flex-wrap gap-2">
        {RELATIONS.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setRelation(r.id)}
            aria-pressed={relation === r.id}
            className={
              'rounded-full border px-3.5 py-2 text-[var(--text-sm)] active:opacity-90 ' +
              (relation === r.id
                ? 'border-accent bg-accent-soft font-semibold text-accent'
                : 'border-line bg-card text-ink')
            }
          >
            {r.label}
          </button>
        ))}
      </div>

      <Card>
        <label htmlFor="their-code" className="block text-[var(--text-sm)] font-semibold">
          اكتب الكود
        </label>
        <p className="mt-1 text-[var(--text-2xs)] text-muted">8 حروف وأرقام زي 3H8X-2KQ7</p>
        <input
          id="their-code"
          value={code}
          onChange={(e) => setCode(formatCodeInput(e.target.value))}
          placeholder="3H8X-2KQ7"
          dir="ltr"
          inputMode="text"
          autoCapitalize="characters"
          className="mt-2 w-full rounded-[var(--radius-md)] border border-line bg-surface-2 px-3 py-3 text-center text-[var(--text-lg)] font-bold tracking-[0.14em] outline-none"
        />
      </Card>

      {error ? <p className="px-1 text-[var(--text-xs)] text-danger">{error}</p> : null}

      <button
        type="button"
        onClick={() => void submit()}
        disabled={busy}
        className="w-full rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] font-semibold text-white active:opacity-90 disabled:opacity-60"
      >
        {busy ? 'بيبعت…' : 'ابعت طلب ربط'}
      </button>

      <div className="flex items-center gap-2 px-1">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[var(--text-2xs)] text-muted">أو</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <Link to="/family/code" className="block">
        <Card className="flex items-center justify-center gap-2 py-3 text-[var(--text-sm)] font-semibold active:opacity-95">
          <Icon name="share" size={16} />
          اعرض الكود بتاعي
        </Card>
      </Link>

      <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
        مفيش حاجة بتتشارك قبل ما هو يوافق. وأي واحد فيكم يقدر يفصل لوحده في أي وقت.
      </p>
    </div>
  );
}
