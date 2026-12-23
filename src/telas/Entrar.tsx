import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { acoes, useLoja } from '../dados/loja';
import { LISTA_RAMOS, RAMOS } from '../dados/ramos';
import { Campo, Capa, Desenho, Erro, ir, Marca, useCor, useEnvio } from '../pecas';
import { duracao } from '../regras';

function Senha({ rotulo, valor, aoMudar, nova = false }: { rotulo: string; valor: string; aoMudar: (v: string) => void; nova?: boolean }) {
  const [ver, setVer] = useState(false);
  return (
    <Campo rotulo={rotulo} ajuda={nova && 'Pelo menos 10 caracteres'}>
      <div className="senha"><input type={ver ? 'text' : 'password'} autoComplete={nova ? 'new-password' : 'current-password'} maxLength={72} value={valor} onChange={e => aoMudar(e.target.value)} />
        <button type="button" className="icone" aria-label={ver ? 'Esconder a senha' : 'Mostrar a senha'} onClick={e => { e.preventDefault(); setVer(!ver); }}>{ver ? <EyeOff /> : <Eye />}</button></div>
    </Campo>
  );
}

function Porta({ titulo, sub, capa, children }: { titulo: string; sub?: ReactNode; capa: ReactNode; children: ReactNode }) {
  useEffect(() => { document.title = `${titulo} | Caderneta`; window.scrollTo(0, 0); }, [titulo]);
  return (
    <main className="porta">
      <div className="porta-lado"><p className="porta-nome">Caderneta</p><div className="porta-meio"><h1>{titulo}</h1>{sub && <p className="porta-sub">{sub}</p>}{children}</div></div>
      <Capa>{capa}</Capa>
    </main>
  );
}

const verExemplo = () => { acoes.verExemplo(); ir('hoje'); };

export function Entrar() {
  const { ramoId, motivo } = useLoja();
  const envio = useEnvio();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  useCor(ramoId);
  function entrar(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !senha) return envio.setErro('Escreva o e-mail e a senha.');
    void envio.envia(() => acoes.entrar(email.trim(), senha));
  }
  return (
    <Porta titulo="Entrar" sub={motivo} capa={<>
      <Desenho ramo={ramoId} />
      <div><h2>Agenda, clientes e caixa no mesmo lugar</h2><p>Dá pra olhar tudo por dentro antes de criar uma conta. Os nomes e valores do exemplo são inventados.</p>
        <button className="botao na-capa" onClick={verExemplo}>Ver com dados de exemplo</button></div>
    </>}>
      <form onSubmit={entrar} noValidate>
        <Campo rotulo="E-mail"><input type="email" autoComplete="username" autoFocus value={email} onChange={e => setEmail(e.target.value)} /></Campo>
        <Senha rotulo="Senha" valor={senha} aoMudar={setSenha} />
        <Erro e={envio} /><button className="botao cheio" disabled={envio.enviando}>Entrar</button>
      </form>
      <p className="porta-troca">Ainda não tem conta? <a className="texto" href="#/criar">Criar conta</a></p>
    </Porta>
  );
}

export function CriarConta() {
  const inicial = useLoja().ramoId;
  const envio = useEnvio();
  const [negocio, setNegocio] = useState('');
  const [ramo, setRamo] = useState(inicial);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const r = RAMOS[ramo];
  useCor(ramo);
  function criar(e: FormEvent) {
    e.preventDefault();
    if (negocio.trim().length < 2) return envio.setErro('Escreva o nome do negócio.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return envio.setErro('Confira o e-mail.');
    if (senha.length < 10) return envio.setErro('A senha precisa de pelo menos 10 caracteres.');
    void envio.envia(async () => { await acoes.criarConta({ negocio: negocio.trim(), ramo, email: email.trim(), senha }); ir('hoje'); });
  }
  return (
    <Porta titulo="Criar conta" capa={<>
      <p>Assim fica a página em que as pessoas marcam</p>
      <div className="previa"><Marca ramo={ramo} /><h2>{negocio.trim() || 'Nome do negócio'}</h2><p>Marque seu horário</p>
        <ul>{r.servicos.slice(0, 4).map(([nome, min]) => <li key={nome}><strong>{nome}</strong><span>{duracao(min)}</span></li>)}</ul></div>
      <p>Os {r.p.Servicos.toLowerCase()} acima são sugestões. Os seus você escolhe no próximo passo.</p>
    </>}>
      <form onSubmit={criar} noValidate>
        <Campo rotulo="Nome do negócio"><input autoComplete="organization" autoFocus maxLength={80} value={negocio} onChange={e => setNegocio(e.target.value)} /></Campo>
        <div className="campo" role="group" aria-label="Ramo"><span>Ramo</span><div className="escolhe-ramo">{LISTA_RAMOS.map(x => <button type="button" key={x.id} aria-pressed={x.id === ramo} onClick={() => setRamo(x.id)}><Marca ramo={x.id} />{x.nome}</button>)}</div></div>
        <Campo rotulo="E-mail"><input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></Campo>
        <Senha rotulo="Senha" valor={senha} aoMudar={setSenha} nova />
        <Erro e={envio} /><button className="botao cheio" disabled={envio.enviando}>Criar conta</button>
      </form>
      <p className="porta-troca">Já tem conta? <a className="texto" href="#/hoje">Entrar</a></p>
    </Porta>
  );
}

export function SemServidor() {
  const { ramoId } = useLoja();
  useCor(ramoId);
  return (
    <Porta titulo="Sem conexão" sub="Não consegui falar com o servidor. Confira a internet e tente de novo. O que já foi salvo continua guardado." capa={<>
      <Desenho ramo={ramoId} />
      <div><h2>O exemplo funciona sem internet</h2><p>Ele fica só neste navegador e não mistura com os dados da sua conta.</p><button className="botao na-capa" onClick={verExemplo}>Ver com dados de exemplo</button></div>
    </>}>
      <button className="botao cheio" onClick={() => void acoes.tentarDeNovo()}>Tentar de novo</button>
    </Porta>
  );
}

/** Trocar a senha e sair. Fica na gaveta que abre pelo nome do negócio. */
export function Conta({ aoFechar }: { aoFechar: () => void }) {
  const troca = useEnvio();
  const saida = useEnvio();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  function trocar(e: FormEvent) {
    e.preventDefault();
    if (!atual) return troca.setErro('Escreva a senha atual.');
    if (nova.length < 10) return troca.setErro('A senha nova precisa de pelo menos 10 caracteres.');
    void troca.envia(async () => { await acoes.trocarSenha(atual, nova); aoFechar(); });
  }
  return (
    <>
      <div className="linhas-acao"><a href="#/pagina" onClick={aoFechar}>Mudar nome e horário do negócio</a></div>
      <form className="troca-senha" onSubmit={trocar} noValidate><h3>Trocar a senha</h3><p className="dica">Os outros aparelhos conectados vão precisar entrar de novo.</p>
        <Senha rotulo="Senha atual" valor={atual} aoMudar={setAtual} /><Senha rotulo="Senha nova" valor={nova} aoMudar={setNova} nova />
        <Erro e={troca} /><button className="botao claro" disabled={troca.enviando}>Trocar senha</button></form>
      <Erro e={saida} /><button className="botao claro" disabled={saida.enviando} onClick={() => void saida.envia(acoes.sair)}>Sair da conta</button>
    </>
  );
}
