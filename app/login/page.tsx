'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="login-loading" />}>
      <LoginPanel />
    </Suspense>
  );
}

function Logo() {
  return (
    <div className="logo">
      <span><b>Bet</b>Lens</span>
      <i aria-hidden="true" />
    </div>
  );
}

function EyeButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      aria-label={active ? 'Ocultar senha' : 'Mostrar senha'}
      className="eye-button"
      onClick={onClick}
      type="button"
    >
      <span className={active ? 'eye active' : 'eye'} />
    </button>
  );
}

function LoginPanel() {
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('modo') === 'cadastro' ? 'cadastro' : 'entrar';
  const [mode, setMode] = useState<'entrar' | 'cadastro'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const redirectParam = searchParams.get('redirect') || '/';
  const redirect = redirectParam.startsWith('/') && !redirectParam.startsWith('//') ? redirectParam : '/';
  const errorMode = searchParams.get('erro');
  const registerMessage = searchParams.get('mensagem') || 'Nao foi possivel criar essa conta.';
  const isRegister = mode === 'cadastro';

  const errorMessage = useMemo(() => {
    if (errorMode === 'login' && !isRegister) return 'Usuario ou senha incorretos.';
    if (errorMode === 'cadastro' && isRegister) return registerMessage;
    return '';
  }, [errorMode, isRegister, registerMessage]);

  return (
    <main className="login-page">
      <section className="shell">
        <header className="topbar">
          <Logo />
          <nav>
            <span className="active">Pre Live</span>
            <span>Ao Vivo</span>
            <span>Analises</span>
            <span>Estatisticas</span>
            <span>Planos</span>
          </nav>
          <div className="live-pill"><i />Tempo real<span /></div>
        </header>

        <section className="content">
          <section className="hero">
            <div className="headline">
              <p>Dados. Analises. Vantagem.</p>
              <h1>Enxergue o jogo.<strong>Venca nas apostas.</strong></h1>
              <span>Leitura pre-live e ao vivo com estatisticas, odds e sinais de pressao em um painel privado.</span>
            </div>

            <div className="insight-row">
              <div><b>128</b><span>Jogos monitorados</span></div>
              <div><b>17</b><span>Alertas live</span></div>
              <div><b>92</b><span>Indice IPT</span></div>
            </div>

            <div className="dashboard">
              <div className="match-card">
                <div className="card-title"><strong>Ao vivo</strong><i /></div>
                <div className="score-board">
                  <div><span className="crest blue" /><b>Manchester City</b></div>
                  <strong>0 - 1</strong>
                  <div><span className="crest red" /><b>Arsenal</b></div>
                </div>
                <em>67:23</em>
                <div className="bars">
                  {[
                    ['66', 'Ataques perigosos', '32'],
                    ['12', 'Remates a baliza', '6'],
                    ['62%', 'Posse de bola', '38%'],
                    ['92', 'Indice de pressao', '48'],
                  ].map(([left, label, right]) => (
                    <div key={label}>
                      <b>{left}</b>
                      <span><i /></span>
                      <b>{right}</b>
                      <small>{label}</small>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pressure-card">
                <div className="card-title"><strong>Indice de pressao</strong><mark>Muito alto</mark></div>
                <div className="pressure-body">
                  <div className="donut"><b>92</b><span>IPT</span></div>
                  <div className="line-chart">
                    {[38, 58, 49, 64, 43, 78, 60, 88].map((height, index) => (
                      <i key={index} style={{ height: `${height}%` }} />
                    ))}
                  </div>
                </div>
              </div>

              <div className="zones-card">
                <div className="card-title"><strong>Zonas de ataque</strong><span>Live map</span></div>
                <div className="pitch">
                  <span>28%</span>
                  <b>44%</b>
                  <span>28%</span>
                </div>
                <div className="mini-grid">
                  <div><span>xG live</span><b>1.83</b></div>
                  <div><span>Remates</span><b>12</b></div>
                  <div><span>Cantos</span><b>7</b></div>
                  <div><span>Cartoes</span><b>2</b></div>
                </div>
              </div>
            </div>
          </section>

          <aside className="auth">
            <div className="auth-card">
              <div className="auth-brand">
                <Logo />
                <p>Inteligencia que decide jogos</p>
              </div>

              <div className="welcome">
                <b>{isRegister ? 'Crie sua conta' : 'Bem-vindo de volta!'}</b>
                <span>{isRegister ? 'Cadastre seu acesso para continuar' : 'Acesse sua conta para continuar'}</span>
              </div>

              <div className="switch">
                <button className={!isRegister ? 'active' : ''} onClick={() => setMode('entrar')} type="button">Entrar</button>
                <button className={isRegister ? 'active' : ''} onClick={() => setMode('cadastro')} type="button">Criar conta</button>
              </div>

              <form action={isRegister ? '/api/auth/register' : '/api/auth/login'} method="post">
                <input type="hidden" name="redirect" value={redirect} />

                <label>
                  <span>Usuario</span>
                  <div className="input-wrap">
                    <i className="user-icon" />
                    <input autoComplete="username" autoFocus name="username" placeholder={isRegister ? 'Crie seu usuario' : 'Digite seu usuario'} type="text" />
                  </div>
                </label>

                <label>
                  <span>Senha</span>
                  <div className="input-wrap">
                    <i className="lock-icon" />
                    <input autoComplete={isRegister ? 'new-password' : 'current-password'} name="password" placeholder={isRegister ? 'Crie sua senha' : 'Digite sua senha'} type={showPassword ? 'text' : 'password'} />
                    <EyeButton active={showPassword} onClick={() => setShowPassword((value) => !value)} />
                  </div>
                </label>

                {isRegister ? (
                  <label>
                    <span>Confirmar senha</span>
                    <div className="input-wrap">
                      <i className="lock-icon" />
                      <input autoComplete="new-password" name="confirmPassword" placeholder="Repita sua senha" type={showConfirmPassword ? 'text' : 'password'} />
                      <EyeButton active={showConfirmPassword} onClick={() => setShowConfirmPassword((value) => !value)} />
                    </div>
                  </label>
                ) : null}

                {!isRegister ? (
                  <div className="options">
                    <label><input defaultChecked type="checkbox" /> Lembrar meus dados</label>
                    <button type="button">Esqueceu a senha?</button>
                  </div>
                ) : null}

                {errorMessage ? <div className="error">{errorMessage}</div> : null}

                <button className="submit" type="submit">{isRegister ? 'Criar e entrar' : 'Entrar'}</button>
              </form>

              <div className="social">
                <span>Ou continue com</span>
                <div><button type="button">G</button><button type="button">f</button><button type="button">@</button></div>
              </div>

              <p className="create">
                {isRegister ? 'Ja tem conta?' : 'Ainda nao tem uma conta?'}
                <button onClick={() => setMode(isRegister ? 'entrar' : 'cadastro')} type="button">
                  {isRegister ? ' Entrar' : ' Criar conta'}
                </button>
              </p>
            </div>
          </aside>
        </section>

        <footer className="bottom">
          <div><b>Pre Live</b><span>Analises completas antes da partida.</span></div>
          <div><b>Ao Vivo</b><span>Dados e estatisticas em tempo real.</span></div>
          <div><b>Alertas inteligentes</b><span>Oportunidades com alta probabilidade.</span></div>
          <div><b>Planos exclusivos</b><span>Acesso completo ao ecossistema BetLens.</span></div>
        </footer>
      </section>

      <style jsx>{`
        .login-page {
          min-height: 100vh;
          color: #f8fbff;
          overflow: hidden;
          background:
            radial-gradient(circle at 18% 22%, rgba(74,255,61,0.14), transparent 26%),
            radial-gradient(circle at 82% 24%, rgba(68,215,255,0.14), transparent 24%),
            linear-gradient(180deg, #02070d 0%, #071521 52%, #02070d 100%);
          padding: 26px 38px 18px;
        }

        .login-page::before {
          content: '';
          position: fixed;
          inset: 36% -10% 0;
          pointer-events: none;
          background:
            linear-gradient(transparent 0 44%, rgba(74,255,61,0.15) 45% 46%, transparent 47%),
            repeating-linear-gradient(90deg, rgba(68,215,255,0.09) 0 1px, transparent 1px 116px);
          transform: perspective(700px) rotateX(61deg);
          transform-origin: bottom;
          opacity: 0.8;
        }

        .shell {
          position: relative;
          z-index: 1;
          min-height: calc(100vh - 44px);
          display: grid;
          grid-template-rows: auto 1fr auto;
          gap: 22px;
        }

        .topbar {
          display: grid;
          grid-template-columns: 320px 1fr 180px;
          align-items: center;
          gap: 24px;
        }

        .logo {
          display: inline-flex;
          align-items: center;
          gap: 10px;
        }

        .logo span {
          display: inline-flex;
          align-items: baseline;
          white-space: nowrap;
          color: #63f43d;
          font-size: 46px;
          line-height: 1;
          font-weight: 950;
          font-style: italic;
          letter-spacing: 0;
          text-shadow: 0 0 24px rgba(99,244,61,0.2);
        }

        .logo span b {
          color: white;
          font-weight: 950;
        }

        .logo i {
          width: 56px;
          height: 56px;
          border-radius: 50%;
          flex: 0 0 auto;
          background:
            radial-gradient(circle at 50% 50%, #0c1218 0 12%, transparent 13%),
            conic-gradient(#111 0 12%, #f8fbff 12% 24%, #111 24% 36%, #f8fbff 36% 48%, #111 48% 60%, #f8fbff 60% 72%, #111 72% 84%, #f8fbff 84% 100%);
          box-shadow: 0 0 0 5px rgba(99,244,61,0.25), 0 0 0 12px rgba(99,244,61,0.10), 0 0 32px rgba(99,244,61,0.35);
        }

        nav {
          display: flex;
          justify-content: center;
          gap: clamp(22px, 3vw, 50px);
          text-transform: uppercase;
          font-size: 14px;
          font-weight: 850;
        }

        nav span {
          position: relative;
          white-space: nowrap;
        }

        nav .active::after {
          content: '';
          position: absolute;
          left: 0;
          right: 0;
          bottom: -14px;
          height: 3px;
          background: #63f43d;
          box-shadow: 0 0 16px rgba(99,244,61,0.75);
        }

        .live-pill {
          justify-self: end;
          height: 42px;
          border-radius: 999px;
          border: 1px solid rgba(99,244,61,0.25);
          background: rgba(7,19,31,0.78);
          display: inline-flex;
          align-items: center;
          gap: 10px;
          padding: 0 16px;
          text-transform: uppercase;
          font-size: 13px;
          font-weight: 950;
        }

        .live-pill i {
          width: 15px;
          height: 23px;
          background: #63f43d;
          clip-path: polygon(52% 0, 9% 55%, 44% 55%, 30% 100%, 92% 38%, 58% 38%);
        }

        .live-pill span {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #63f43d;
          box-shadow: 0 0 16px rgba(99,244,61,0.8);
        }

        .content {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(410px, 470px);
          gap: 32px;
          align-items: stretch;
        }

        .hero {
          min-width: 0;
          display: grid;
          grid-template-columns: minmax(390px, 0.58fr) minmax(500px, 0.82fr);
          gap: 28px;
          align-items: stretch;
        }

        .headline {
          padding-top: 38px;
        }

        .headline p {
          margin: 0;
          color: #63f43d;
          font-size: 18px;
          font-weight: 950;
          letter-spacing: 5px;
          text-transform: uppercase;
        }

        .headline h1 {
          margin: 12px 0 0;
          max-width: 600px;
          color: white;
          font-size: clamp(48px, 5vw, 74px);
          line-height: 0.98;
          font-weight: 950;
          text-transform: uppercase;
        }

        .headline h1 strong {
          display: block;
          color: #63f43d;
          margin-top: 8px;
        }

        .headline > span {
          display: block;
          margin-top: 18px;
          max-width: 500px;
          color: #edf5fb;
          font-size: 19px;
          line-height: 1.45;
        }

        .insight-row {
          margin-top: 24px;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
        }

        .insight-row div,
        .match-card,
        .pressure-card,
        .zones-card,
        .auth-card,
        .bottom div {
          border: 1px solid rgba(50,255,122,0.23);
          background: linear-gradient(180deg, rgba(5,20,31,0.82), rgba(3,12,20,0.88));
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.08), 0 22px 70px rgba(0,0,0,0.28);
          backdrop-filter: blur(12px);
        }

        .insight-row div {
          min-height: 92px;
          border-radius: 12px;
          padding: 15px;
        }

        .insight-row b {
          display: block;
          color: white;
          font-size: 34px;
          line-height: 1;
        }

        .insight-row span {
          display: block;
          margin-top: 8px;
          color: #a7bac9;
          font-size: 12px;
          font-weight: 850;
          text-transform: uppercase;
        }

        .dashboard {
          display: grid;
          grid-template-columns: 1fr 1fr;
          grid-template-rows: auto 1fr;
          gap: 16px;
          align-content: center;
        }

        .match-card {
          grid-row: 1 / 3;
          border-radius: 14px;
          padding: 18px;
          align-self: center;
        }

        .card-title {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }

        .card-title strong {
          font-size: 13px;
          text-transform: uppercase;
        }

        .card-title > i {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #ff363f;
        }

        .card-title mark,
        .card-title span {
          border-radius: 7px;
          background: rgba(99,244,61,0.18);
          color: #63f43d;
          padding: 6px 9px;
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .score-board {
          margin-top: 18px;
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: center;
          gap: 14px;
          text-align: center;
        }

        .score-board > strong {
          font-size: 45px;
          letter-spacing: 6px;
        }

        .score-board b {
          display: block;
          margin-top: 8px;
          font-size: 11px;
          text-transform: uppercase;
        }

        .crest {
          display: inline-block;
          width: 44px;
          height: 44px;
          border-radius: 50%;
          border: 3px solid white;
        }

        .blue { background: linear-gradient(135deg, #6fd8ff, #104a9f); }
        .red { background: linear-gradient(135deg, #f5cd47, #db2537); }

        .match-card > em {
          display: block;
          margin-top: -4px;
          text-align: center;
          font-size: 16px;
          font-style: normal;
          font-weight: 900;
        }

        .bars {
          margin-top: 18px;
          display: grid;
          gap: 13px;
        }

        .bars div {
          display: grid;
          grid-template-columns: 48px 1fr 48px;
          align-items: center;
          gap: 10px;
          position: relative;
          padding-top: 15px;
        }

        .bars small {
          position: absolute;
          top: 0;
          left: 62px;
          right: 62px;
          text-align: center;
          font-size: 10px;
          font-weight: 900;
          text-transform: uppercase;
        }

        .bars b {
          font-size: 13px;
        }

        .bars span {
          height: 4px;
          border-radius: 999px;
          background: linear-gradient(90deg, #63f43d 0 52%, #ff303a 52% 100%);
        }

        .pressure-card,
        .zones-card {
          border-radius: 14px;
          padding: 16px;
        }

        .pressure-body {
          margin-top: 16px;
          display: grid;
          grid-template-columns: 96px 1fr;
          gap: 18px;
          align-items: center;
        }

        .donut {
          width: 92px;
          height: 92px;
          border-radius: 50%;
          background: radial-gradient(circle, #08121d 0 50%, transparent 51%), conic-gradient(#63f43d 0 78%, rgba(255,255,255,0.12) 78% 100%);
          display: grid;
          place-items: center;
        }

        .donut b {
          font-size: 30px;
          line-height: 1;
        }

        .donut span {
          margin-top: -18px;
          font-size: 11px;
          font-weight: 900;
        }

        .line-chart {
          height: 92px;
          display: grid;
          grid-template-columns: repeat(8, 1fr);
          gap: 7px;
          align-items: end;
          padding: 8px;
          border-left: 1px solid rgba(255,255,255,0.08);
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }

        .line-chart i {
          border-radius: 999px 999px 0 0;
          background: linear-gradient(180deg, #88ff52, #0aa31f);
        }

        .pitch {
          margin-top: 14px;
          min-height: 104px;
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          align-items: center;
          text-align: center;
          border-radius: 12px;
          border: 1px solid rgba(99,244,61,0.18);
          background: linear-gradient(90deg, transparent 49%, rgba(99,244,61,0.34) 50%, transparent 51%), rgba(5,40,25,0.34);
        }

        .pitch span,
        .pitch b {
          font-size: 21px;
          font-weight: 950;
        }

        .pitch b {
          color: #fff76b;
        }

        .mini-grid {
          margin-top: 10px;
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 8px;
        }

        .mini-grid div {
          border: 1px solid rgba(80,160,190,0.22);
          border-radius: 8px;
          padding: 10px;
          background: rgba(5,16,28,0.78);
        }

        .mini-grid span {
          color: #63f43d;
          font-size: 10px;
          font-weight: 950;
        }

        .mini-grid b {
          display: block;
          margin-top: 6px;
          font-size: 23px;
        }

        .auth {
          display: grid;
          align-items: center;
        }

        .auth-card {
          min-height: 650px;
          border-radius: 16px;
          padding: 36px 36px 24px;
          background: linear-gradient(180deg, rgba(6,28,43,0.90), rgba(3,11,18,0.94));
        }

        .auth-brand {
          text-align: center;
          border-bottom: 1px solid rgba(255,255,255,0.08);
          padding-bottom: 24px;
        }

        .auth-brand .logo {
          justify-content: center;
          transform: scale(0.82);
        }

        .auth-brand p {
          margin: 8px 0 0;
          font-size: 12px;
          font-weight: 900;
          letter-spacing: 3px;
          text-transform: uppercase;
        }

        .welcome {
          margin-top: 24px;
          text-align: center;
        }

        .welcome b {
          color: #63f43d;
          font-size: 17px;
          text-transform: uppercase;
        }

        .welcome span {
          display: block;
          margin-top: 7px;
          color: white;
          font-size: 15px;
        }

        .switch {
          margin-top: 22px;
          height: 42px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px;
          padding: 5px;
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 12px;
          background: rgba(255,255,255,0.035);
        }

        .switch button {
          border: 0;
          border-radius: 8px;
          color: #9badbd;
          background: transparent;
          font-weight: 950;
          text-transform: uppercase;
          font-size: 11px;
        }

        .switch button.active {
          color: #06130b;
          background: linear-gradient(180deg, #81ff4c, #10bd1d);
        }

        form {
          margin-top: 22px;
          display: grid;
          gap: 15px;
        }

        label {
          display: grid;
          gap: 8px;
        }

        label > span {
          color: #63f43d;
          font-size: 13px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .input-wrap {
          height: 54px;
          display: flex;
          align-items: center;
          gap: 13px;
          border-radius: 8px;
          border: 1px solid rgba(180,215,240,0.18);
          background: rgba(7,19,31,0.72);
          padding: 0 14px;
        }

        .input-wrap:focus-within {
          border-color: rgba(99,244,61,0.62);
          box-shadow: 0 0 0 1px rgba(99,244,61,0.2), 0 0 24px rgba(99,244,61,0.14);
        }

        .user-icon {
          width: 18px;
          height: 18px;
          border: 2px solid #e7eef5;
          border-radius: 50%;
          position: relative;
          flex: 0 0 auto;
        }

        .user-icon::after {
          content: '';
          position: absolute;
          left: -5px;
          right: -5px;
          bottom: -10px;
          height: 10px;
          border: 2px solid #e7eef5;
          border-top: 0;
          border-radius: 0 0 12px 12px;
        }

        .lock-icon {
          width: 18px;
          height: 16px;
          border: 2px solid #e7eef5;
          border-radius: 3px;
          position: relative;
          flex: 0 0 auto;
          margin-top: 8px;
        }

        .lock-icon::before {
          content: '';
          position: absolute;
          width: 12px;
          height: 11px;
          left: 1px;
          top: -12px;
          border: 2px solid #e7eef5;
          border-bottom: 0;
          border-radius: 9px 9px 0 0;
        }

        input {
          min-width: 0;
          flex: 1;
          height: 100%;
          border: 0;
          outline: 0;
          background: transparent;
          color: white;
          font-size: 15px;
          font-weight: 750;
        }

        input::placeholder {
          color: #c2cad3;
        }

        .eye-button {
          width: 28px;
          height: 28px;
          display: grid;
          place-items: center;
          border: 0;
          background: transparent;
        }

        .eye {
          width: 20px;
          height: 12px;
          border: 2px solid #dfe8f1;
          border-radius: 50%;
          position: relative;
        }

        .eye::after {
          content: '';
          position: absolute;
          width: 5px;
          height: 5px;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          border-radius: 50%;
          background: #dfe8f1;
        }

        .eye.active {
          border-color: #63f43d;
        }

        .eye.active::after {
          background: #63f43d;
        }

        .options {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          font-size: 13px;
        }

        .options label {
          display: flex;
          align-items: center;
          gap: 8px;
          color: white;
        }

        .options input {
          width: 15px;
          height: 15px;
          accent-color: #63f43d;
        }

        .options button,
        .create button {
          border: 0;
          background: transparent;
          color: #63f43d;
          font-weight: 850;
        }

        .error {
          min-height: 38px;
          border-radius: 8px;
          border: 1px solid rgba(255,77,93,0.38);
          background: rgba(255,77,93,0.12);
          color: #ffd4da;
          display: flex;
          align-items: center;
          padding: 0 12px;
          font-size: 12px;
          font-weight: 850;
        }

        .submit {
          height: 56px;
          border-radius: 8px;
          border: 0;
          color: #06130b;
          background: linear-gradient(180deg, #81ff4c, #10bd1d);
          box-shadow: 0 14px 40px rgba(50,255,70,0.23), inset 0 1px 0 rgba(255,255,255,0.36);
          font-size: 18px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .social {
          margin-top: 24px;
          display: grid;
          gap: 14px;
          text-align: center;
          color: #c6d0da;
          font-size: 12px;
          text-transform: uppercase;
        }

        .social div {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
        }

        .social button {
          height: 52px;
          border-radius: 8px;
          border: 1px solid rgba(180,215,240,0.13);
          background: rgba(7,19,31,0.72);
          color: white;
          font-size: 24px;
          font-weight: 950;
        }

        .create {
          margin: 20px 0 0;
          padding-top: 17px;
          border-top: 1px solid rgba(255,255,255,0.08);
          text-align: center;
          font-size: 14px;
        }

        .bottom {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
        }

        .bottom div {
          min-height: 88px;
          border-radius: 12px;
          padding: 18px;
        }

        .bottom b {
          color: #63f43d;
          font-size: 16px;
          text-transform: uppercase;
        }

        .bottom span {
          display: block;
          margin-top: 7px;
          color: #d9e2ea;
          font-size: 14px;
          line-height: 1.35;
        }

        @media (max-width: 1280px) {
          .login-page {
            overflow: auto;
          }

          .topbar,
          .content,
          .hero {
            grid-template-columns: 1fr;
          }

          .topbar,
          nav {
            justify-items: center;
          }

          nav {
            flex-wrap: wrap;
          }

          .live-pill {
            justify-self: center;
          }

          .auth {
            justify-items: center;
          }

          .auth-card {
            width: min(470px, 100%);
          }

          .bottom {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 760px) {
          .login-page {
            padding: 18px;
          }

          .logo span {
            font-size: 38px;
          }

          .logo i {
            width: 46px;
            height: 46px;
          }

          .headline h1 {
            font-size: 42px;
          }

          .insight-row,
          .dashboard,
          .bottom,
          .mini-grid {
            grid-template-columns: 1fr;
          }

          .match-card {
            grid-row: auto;
          }

          .score-board {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
      <style jsx global>{`
        .login-loading {
          min-height: 100vh;
          background: #02070d;
        }
      `}</style>
    </main>
  );
}
