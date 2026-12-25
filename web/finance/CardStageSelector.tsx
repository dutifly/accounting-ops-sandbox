import type { AppProps, CardStage } from '../../contract'

export function CardStageSelector({store, save}:AppProps) {
  function change(select:HTMLSelectElement) {
    const menu = select.closest('details')
    save({type:'card.stage', stage:select.value as CardStage}).then(()=>{
      if (menu) menu.open = false
    }).catch(()=>{})
  }
  return <label>Suspense review
    <select aria-label="Suspense review" value={store.cardStage} onChange={e=>change(e.target)}>
      <option value="closeout_2026_12_11">Dec 11, 2026 — Year-End Suspense Closeout</option>
      <option value="tax_dispute_2027_02_08">Feb 8, 2027 — CPA Tax Estimate &amp; Owner&apos;s Draw Inquiry</option>
    </select>
  </label>
}
