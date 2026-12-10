import { useState } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/i18n/LanguageContext';

const seasonMonths = [9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8];
const names = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

interface Props {
  athleteId: string;
  athleteName: string;
  surfLevel?: string | null;
  seasonStart: number;
  getUserId: () => string | undefined;
}

export default function NewPaymentDialog({ athleteId, athleteName, surfLevel, seasonStart, getUserId }: Props) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState('9');
  const [plan, setPlan] = useState('none');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { t } = useLanguage();
  const { toast } = useToast();
  const queries = useQueryClient();
  const prefix = 'admin.paymentManagement.';
  const availableMonths = seasonMonths.filter(m => surfLevel?.trim().toLowerCase() !== 'learning' || (m !== 7 && m !== 8));

  const submit = async () => {
    if (saving) return;
    const userId = getUserId();
    if (!userId) { setError(t('login.sessionExpired')); return; }
    setSaving(true);
    setError('');
    try {
      const response = await supabase.functions.invoke('create-payment', {
        body: { userId, athleteId, seasonStart, month: Number(month), planType: plan === 'none' ? null : plan },
      });
      let result = response.data;
      if (response.error && 'context' in response.error && response.error.context instanceof Response) {
        result = await response.error.context.json().catch(() => null);
      }
      if (response.error || !result?.ok) {
        const code = ['duplicate', 'learning', 'forbidden', 'invalid'].includes(result?.code) ? result.code : 'unavailable';
        setError(t(`${prefix}newPaymentErrors.${code}`));
        return;
      }
      await Promise.all(['athlete-payments', 'athlete-all-payments', 'all-payments-summary', 'payment-seasons'].map(queryKey => queries.invalidateQueries({ queryKey: [queryKey] })));
      setOpen(false);
      toast({ title: t(`${prefix}newPaymentSuccess`) });
    } catch {
      setError(t(`${prefix}newPaymentErrors.unavailable`));
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={value => { if (!saving) { setOpen(value); setError(''); } }}>
      <Button variant="outline" className="w-full sm:w-auto" onClick={() => { setOpen(true); setError(''); }}>
        <Plus className="h-4 w-4 mr-2 shrink-0" />{t(`${prefix}newPayment`)}
      </Button>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t(`${prefix}newPayment`)}</DialogTitle>
          <DialogDescription>{athleteName} · {seasonStart}/{seasonStart + 1}</DialogDescription>
        </DialogHeader>
        <form onSubmit={event => { event.preventDefault(); void submit(); }} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-payment-month">{t(`${prefix}month`)}</Label>
            <Select value={month} onValueChange={setMonth} disabled={saving}>
              <SelectTrigger id="new-payment-month"><SelectValue /></SelectTrigger>
              <SelectContent>{availableMonths.map(m => (
                <SelectItem key={m} value={String(m)}>{t(`${prefix}months.${names[m - 1]}`)} {m >= 9 ? seasonStart : seasonStart + 1}</SelectItem>
              ))}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-payment-plan">{t(`${prefix}planType`)}</Label>
            <Select value={plan} onValueChange={setPlan} disabled={saving}>
              <SelectTrigger id="new-payment-plan"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t(`${prefix}noPlan`)}</SelectItem>
                <SelectItem value="month">{t(`${prefix}monthlyPlan`)}</SelectItem>
                {['pack1', 'pack5', 'pack10', 'daily'].map(p => <SelectItem key={p} value={p}>{t(`${prefix}${p}`)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}{t('common.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}