'use client';

import { BetLensShell } from '@/components/BetLensShell';

export default function LayGoleadaPage() {
  return (
    <BetLensShell
      title="Lay Goleada"
      subtitle="Scanner premium para proteção contra placares improváveis de goleada."
    >
      <section style={{
          marginTop: 16,
          border: '1px solid rgba(30, 232, 139, 0.25)',
          borderRadius: 18,
          padding: 24,
          background: 'linear-gradient(135deg, rgba(7, 25, 38, 0.96), rgba(3, 10, 18, 0.98))'
        }}>
          <span style={{ color: '#e5d36a', fontSize: 11, fontWeight: 900, textTransform: 'uppercase' }}>
            BetLens Intelligence
          </span>
          <h2 style={{ margin: '8px 0', fontSize: 24 }}>Lay Goleada ainda sem jogos reais</h2>
          <p style={{ margin: 0, color: '#9db6cc', fontWeight: 800 }}>
            Removi todos os exemplos demonstrativos. Esta aba será preenchida apenas quando conectarmos os dados reais do PocketBase/API.
          </p>
        </section>
    </BetLensShell>
  );
}
