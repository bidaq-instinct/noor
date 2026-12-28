/**
 * كودي: the one thing another phone needs. A QR for a camera, and ten
 * characters for a person reading it aloud.
 */
import { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Icon } from '../../components/ui/Icon';
import { useFamily } from '../../lib/family/store';
import { qrPayload } from '../../lib/family/qr';
import { QrCode } from './QrCode';

export function CodePage() {
  const account = useFamily((s) => s.account);
  const [copied, setCopied] = useState(false);

  if (!account) {
    return (
      <div className="space-y-3 pb-6">
        <PageHeader title="كودي" to="/family" />
        <Card>
          <p className="text-[var(--text-sm)] text-muted">لسه مفيش حساب. اعمله الأول عشان يبقى ليك كود.</p>
        </Card>
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(account.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    const text = `كودي في نور: ${account.code} — دوّر عليّ بيه في «بيتنا» وهبعتلك طلب ربط.`;
    try {
      if (navigator.share) await navigator.share({ text });
      else await navigator.clipboard?.writeText(text);
    } catch {
      // the person closed the share sheet: nothing to do
    }
  };

  return (
    <div className="space-y-3 pb-6">
      <PageHeader title="الكود بتاعي" subtitle="خليه يمسحه بكاميرا موبايله، أو ابعتهوله" to="/family" />

      <Card className="text-center">
        <div className="mx-auto w-fit rounded-[var(--radius-md)] border border-line p-3">
          <QrCode payload={qrPayload(account.code)} size={176} />
        </div>
        <p className="mt-3 select-all text-[var(--text-xl)] font-bold tracking-[0.14em]" dir="ltr">
          {account.code}
        </p>
        <p className="mt-1 text-[var(--text-xs)] text-muted">كودك الدايم — بيشتغل مع أي فرد في العيلة</p>
      </Card>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void copy()}
          className="flex flex-1 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-card py-3 text-[var(--text-sm)] font-semibold active:bg-surface-2"
        >
          <Icon name="copy" size={16} />
          {copied ? 'اتنسخ' : 'انسخ'}
        </button>
        <button
          type="button"
          onClick={() => void share()}
          className="flex flex-1 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-card py-3 text-[var(--text-sm)] font-semibold active:bg-surface-2"
        >
          <Icon name="share" size={16} />
          شارك
        </button>
      </div>

      <Card className="flex items-start gap-2">
        <Icon name="refresh" size={15} />
        <p className="text-[var(--text-xs)] leading-relaxed text-muted">
          لو الكود وصل لحد مش عايزه، ابعتله كود جديد وبس — اللي متربطين بيك بيفضلوا متربطين.
        </p>
      </Card>

      <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
        أي حد عنده الكود يقدر يبعتلك طلب ربط، ومش هيحصل حاجة غير لما توافق.
      </p>
    </div>
  );
}
