/** Exercita a tela Tailscale com o renderizador do OpenTUI e respostas locais sintéticas. */
import { expect, spyOn, test } from "bun:test";
import { createTestRenderer } from "@opentui/core/testing";
import "../../desktop/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import * as escolha from "../commands/edition.ts";
import * as pareamento from "../commands/remote-tailscale.ts";
import { withEdition, type EditionId } from "../core/app/edition.ts";
import * as sobre from "../core/cli/commands/about.ts";
import { mountTui } from "../core/tui/index.ts";
import { themes } from "../core/tui/theme.ts";
import * as rede from "../tailscale/status.ts";
import type { NetcheckResult, TailscalePeer, TailscaleSnapshot } from "../tailscale/status.ts";
import { resetTuiLanguage } from "../tui/i18n.ts";
import { resetIcons } from "../tui/icons.ts";
import { tailscaleScreen, tailscaleSummary } from "../tui/tailscale.ts";

function status(state: string, dados: Partial<TailscaleSnapshot> = {}): TailscaleSnapshot {
  return { installed: true, state, version: "", health: [], peers: [], serve: [], ...dados };
}

function maquina(name: string, dados: Partial<TailscalePeer> = {}): TailscalePeer {
  return {
    id: name, name, dnsName: name + ".lab.invalid", ips: [], os: "linux", online: true,
    active: false, relay: "", curAddr: "", rxBytes: 0, txBytes: 0, exitNode: false,
    exitNodeOption: false, tags: [], ...dados,
  };
}

async function controles(inicial: TailscaleSnapshot) {
  const ui = await createTestRenderer({ width: 160, height: 42 });
  const coleta = spyOn(rede, "collect").mockResolvedValue(inicial);
  const diagnostico = spyOn(rede, "runNetcheck").mockResolvedValue(undefined);
  const login = spyOn(pareamento, "loginWithQr").mockResolvedValue(0);
  const suspender = spyOn(ui.renderer, "suspend").mockResolvedValue(undefined);
  const retomar = spyOn(ui.renderer, "resume").mockResolvedValue(undefined);

  const encerrado = mountTui(ui.renderer, { initialTab: "tailscale" }, themes.night);
  const quadro = async () => {
    // Libera as continuações das promessas de login e coleta antes de capturar o quadro.
    await new Promise<void>((resolve) => setImmediate(resolve));
    await ui.renderOnce();
    return ui.captureCharFrame();
  };
  const tecla = async (nome: string) => {
    ui.mockInput.pressKey(nome);
    return quadro();
  };
  return {
    ui, quadro, tecla, coleta, diagnostico, login, suspender, retomar,
    async fechar() {
      try {
        ui.renderer.destroy();
        await encerrado;
      } finally {
        for (const espiao of [coleta, diagnostico, login, suspender, retomar]) espiao.mockRestore();
      }
    },
  };
}

async function naTela(edicao: EditionId, inicial: TailscaleSnapshot, conferir: (tela: Awaited<ReturnType<typeof controles>>) => Promise<void>) {
  using sugestao = spyOn(escolha, "suggestedEdition").mockReturnValue(edicao);
  using resumo = spyOn(sobre, "systemSummary").mockReturnValue("host de teste");
  const idioma = process.env.SETUPVIBE_LANG;
  const icones = process.env.SETUPVIBE_ICONS;
  process.env.SETUPVIBE_LANG = "pt-BR";
  process.env.SETUPVIBE_ICONS = "0";
  resetIcons();
  try {
    await withEdition(edicao, async () => {
      const tela = await controles(inicial);
      try {
        await tela.quadro();
        await conferir(tela);
      } finally {
        await tela.fechar();
      }
    });
  } finally {
    if (idioma === undefined) delete process.env.SETUPVIBE_LANG;
    else process.env.SETUPVIBE_LANG = idioma;
    if (icones === undefined) delete process.env.SETUPVIBE_ICONS;
    else process.env.SETUPVIBE_ICONS = icones;
    resetTuiLanguage();
    resetIcons();
  }
}

function rodape(quadro: string): string {
  return quadro.trimEnd().split("\n").at(-1)!;
}

const ofereceLogin = () => tailscaleScreen.keys?.some(({ press }) => press === "l");

test("Remote passa de cliente ausente a login pendente, recupera a falha e pareia uma vez por tentativa", async () => {
  await naTela("remote", status("", { installed: false }), async (tela) => {
    expect(await tela.quadro()).toContain("setupvibe install tailscale");
    expect(ofereceLogin()).toBe(false);
    expect(tailscaleSummary(status("", { installed: false }))).toEqual({ state: "", ok: false, online: 0, total: 0 });
    await tela.tecla("n");
    await tela.tecla("l");
    expect(tela.diagnostico).not.toHaveBeenCalled();
    expect(tela.login).not.toHaveBeenCalled();

    const url = "https://login.lab.invalid/autorizar";
    tela.coleta.mockResolvedValue(status("NeedsLogin", { authUrl: url }));
    const pendente = await tela.tecla("u");
    expect(pendente).toContain("precisa de login");
    expect(pendente).toContain(url);
    expect(rodape(pendente)).toContain("Login QR");
    expect(ofereceLogin()).toBe(true);
    expect(await tela.tecla("?")).toContain("Login QR");
    await tela.tecla("?");

    const tentativa = Promise.withResolvers<number>();
    tela.login.mockReturnValueOnce(tentativa.promise);
    const coletasAntesDoLogin = tela.coleta.mock.calls.length;
    try {
      const linhas = pendente.trimEnd().split("\n");
      await tela.ui.mockMouse.click(rodape(pendente).indexOf("Login QR"), linhas.length - 1);
      await tela.quadro();
      expect(tela.login).toHaveBeenCalledTimes(1);
      await tela.tecla("l");
      expect(tela.login).toHaveBeenCalledTimes(1);
      expect(tela.suspender).toHaveBeenCalledTimes(1);
      expect(tela.retomar).not.toHaveBeenCalled();
      expect(tela.coleta).toHaveBeenCalledTimes(coletasAntesDoLogin);
    } finally {
      tela.coleta.mockResolvedValue(status("Stopped"));
      tentativa.reject(new Error("pareamento interrompido"));
      await tela.quadro();
    }
    expect(tela.retomar).toHaveBeenCalledTimes(1);
    expect(tela.coleta).toHaveBeenCalledTimes(coletasAntesDoLogin + 1);
    expect(await tela.quadro()).toContain("sudo tailscale up");
    expect(ofereceLogin()).toBe(true);

    tela.login.mockResolvedValueOnce(1);
    expect(await tela.tecla("l")).toContain("parado");
    expect(tela.coleta).toHaveBeenCalledTimes(coletasAntesDoLogin + 2);
    expect(ofereceLogin()).toBe(true);
    tela.coleta.mockResolvedValue(status("Running"));
    const conectado = await tela.tecla("l");
    expect(conectado).toContain("● conectado");
    expect(rodape(conectado)).not.toContain("Login QR");
    expect(tela.coleta).toHaveBeenCalledTimes(coletasAntesDoLogin + 3);
    expect(tela.retomar).toHaveBeenCalledTimes(3);
    expect(ofereceLogin()).toBe(false);
    await tela.tecla("l");
    expect(tela.login).toHaveBeenCalledTimes(3);
  });
});

test("Uma resposta antiga não desfaz o estado nem as teclas da coleta mais recente", async () => {
  await naTela("remote", status("NeedsLogin"), async (tela) => {
    const anterior = Promise.withResolvers<TailscaleSnapshot>();
    tela.coleta.mockReturnValueOnce(anterior.promise).mockResolvedValue(status("Running"));
    try {
      await tela.tecla("u");
      expect(await tela.tecla("u")).toContain("● conectado");
    } finally {
      anterior.resolve(status("Stopped"));
    }
    const final = await tela.quadro();
    expect(final).toContain("● conectado");
    expect(rodape(final)).not.toContain("Login QR");
    await tela.tecla("l");
    expect(tela.login).not.toHaveBeenCalled();
  });
});

test("Ao voltar de Sobre, o rodapé e o status acompanham a nova entrada na tela", async () => {
  await naTela("remote", status("Running"), async (tela) => {
    const pendente = Promise.withResolvers<TailscaleSnapshot>();
    tela.coleta.mockReturnValueOnce(pendente.promise).mockResolvedValue(status("NeedsLogin"));
    try {
      await tela.tecla("u");
      const sobre = await tela.tecla("7");
      expect(sobre).toContain("Sobre");
      expect(rodape(sobre)).not.toContain("Login QR");
      const retorno = await tela.tecla("5");
      expect(retorno).toContain("precisa de login");
      expect(rodape(retorno)).toContain("Login QR");
    } finally {
      pendente.resolve(status("Running"));
    }
    const atual = await tela.quadro();
    expect(atual).toContain("precisa de login");
    expect(rodape(atual)).toContain("Login QR");
  });
});

test("O fim do QR retoma o terminal e coleta uma vez mesmo com outra tela aberta", async () => {
  await naTela("remote", status("NeedsLogin"), async (tela) => {
    const qr = Promise.withResolvers<number>();
    tela.login.mockReturnValueOnce(qr.promise);
    const antes = tela.coleta.mock.calls.length;
    try {
      await tela.tecla("l");
      await tela.tecla("7");
      expect(tela.retomar).not.toHaveBeenCalled();
      tela.coleta.mockResolvedValue(status("Running"));
    } finally {
      qr.resolve(0);
    }
    const sobre = await tela.quadro();
    expect(tela.retomar).toHaveBeenCalledTimes(1);
    expect(tela.coleta).toHaveBeenCalledTimes(antes + 1);
    expect(sobre).toContain("Sobre");
    expect(rodape(sobre)).not.toContain("Login QR");
    const proxima = Promise.withResolvers<TailscaleSnapshot>();
    tela.coleta.mockReturnValueOnce(proxima.promise);
    try {
      expect(await tela.tecla("5")).toContain("● conectado");
    } finally {
      proxima.resolve(status("Stopped"));
    }
    expect(rodape(await tela.quadro())).toContain("Login QR");
  });
});

test("Encerrar a sessão durante o QR impede a retomada de um terminal já fechado", async () => {
  await naTela("remote", status("NeedsLogin"), async (tela) => {
    const qr = Promise.withResolvers<number>();
    tela.login.mockReturnValueOnce(qr.promise);
    const antes = tela.coleta.mock.calls.length;
    try {
      await tela.tecla("l");
      expect(tela.suspender).toHaveBeenCalledTimes(1);
      tela.ui.renderer.destroy();
    } finally {
      qr.resolve(0);
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
    expect(tela.retomar).not.toHaveBeenCalled();
    expect(tela.coleta).toHaveBeenCalledTimes(antes);
  });
});

for (const edicao of ["macos", "windows"] as const) {
  test(`A edição ${edicao} exibe o estado pendente e mantém o login por QR exclusivo da Remote`, async () => {
    await naTela(edicao, status("NeedsLogin"), async (tela) => {
      expect(await tela.quadro()).toContain("precisa de login");
      expect(ofereceLogin()).toBe(false);
      await tela.tecla("l");
      expect(tela.suspender).not.toHaveBeenCalled();
      expect(tela.login).not.toHaveBeenCalled();
    });
  });
}

test("Status e Serve mostram máquina, destinos, avisos e detalhes do par selecionado", async () => {
  using agora = spyOn(Date, "now").mockReturnValue(Date.UTC(2030, 0, 1));
  const direto = maquina("direto", {
    ips: ["192.0.2.1", "2001:db8::1"], user: "ana@lab.invalid", curAddr: "192.0.2.9:42",
    rxBytes: 1536, txBytes: 10, exitNode: true, keyExpiry: "2030-01-05T00:00:00Z",
  });
  const relay = maquina("retransmitido", { active: true, relay: "lab", tags: ["tag:equipe"], exitNodeOption: true, lastSeen: "2029-12-31T23:50:00Z" });
  const dados = status("Running", {
    version: "1.2.3", tailnet: { name: "laboratório", magicDNSEnabled: true, magicDNSSuffix: "lab.invalid" },
    self: { ...maquina("estacao", { ips: ["192.0.2.10"], tags: ["tag:teste"], keyExpiry: "2030-01-07T00:00:00Z" }), routes: ["192.0.2.0/24"], capabilities: ["ssh"], certDomains: ["lab.invalid"] },
    peers: [direto, relay, maquina("ocioso"), maquina("desligado", { online: false })], exitNodeInUse: "direto",
    serve: ["https://web.lab.invalid/app → http://127.0.0.1:8080 (Funnel)", "service catalogo"],
    health: ["DNS de teste indisponível"],
  });
  await naTela("remote", dados, async (tela) => {
    const quadro = await tela.quadro();
    for (const trecho of ["estacao", "MagicDNS on", "2030-01-07 (6 dias)", "3/4 online", "Serve e Funnel (2)",
      "https://web.lab.invalid/app", "→ http://127.0.0.1:8080 (Funnel)", "service catalogo", "! DNS de teste indisponível",
      "ana@lab.invalid", "192.0.2.9:42", "1.5 KB", "2030-01-05 (4 dias)"]) expect(quadro).toContain(trecho);
    expect(await tela.tecla("j")).toContain("tag:equipe");
    expect(await tela.quadro()).toContain("relay lab");
    expect(await tela.quadro()).toContain("10 min");
    expect(await tela.tecla("ARROW_DOWN")).toContain("ocioso.lab.invalid");
    expect(await tela.tecla("ARROW_UP")).toContain("retransmitido.lab.invalid");
    expect(await tela.tecla("k")).toContain("direto.lab.invalid");

    const linhas = (await tela.quadro()).split("\n");
    const y = linhas.findIndex((linha) => linha.includes("desligado"));
    expect(y).toBeGreaterThanOrEqual(0);
    await tela.ui.mockMouse.click(linhas[y]!.indexOf("desligado"), y);
    expect(await tela.quadro()).toContain("desligado.lab.invalid");
    tela.coleta.mockResolvedValue({
      ...dados, peers: [direto], serve: [], health: [],
      self: { ...dados.self!, keyExpiry: "2030-02-01T00:00:00Z" },
      tailnet: { ...dados.tailnet!, magicDNSEnabled: false },
    });
    const atualizado = await tela.tecla("u");
    expect(atualizado).toContain("direto.lab.invalid");
    expect(atualizado).toContain("MagicDNS off");
    expect(atualizado).toContain("2030-02-01 (31 dias)");
    expect(atualizado).toContain("Serve e Funnel (0)");
    expect(atualizado).not.toContain("web.lab.invalid");
    expect(atualizado).toContain("sem avisos");
    tela.coleta.mockResolvedValue(status("Running"));
    expect(await tela.tecla("u")).toContain("Nenhuma outra máquina");
  });
});

test("Netcheck indica progresso, evita consulta duplicada e permite repetir o diagnóstico", async () => {
  await naTela("remote", status("Running"), async (tela) => {
    const pedido = Promise.withResolvers<NetcheckResult | undefined>();
    tela.diagnostico.mockReturnValueOnce(pedido.promise);
    try {
      expect(await tela.tecla("n")).toContain("testando…");
      await tela.tecla("n");
      expect(tela.diagnostico).toHaveBeenCalledTimes(1);
    } finally {
      pedido.resolve({ udp: true, ipv4: true, ipv6: false, upnp: false, pmp: true, pcp: false,
        hardNat: true, captivePortal: false, preferred: "Lisboa", latencies: [{ region: "Lisboa", ms: 17 }] });
      await tela.quadro();
    }
    expect(await tela.quadro()).toMatch(/UDP sim\s+IPv4 sim\s+IPv6 não/);
    // O painel de serviços tem altura fixa. Role sobre o painel até as latências.
    const linhas = (await tela.quadro()).split("\n");
    const y = linhas.findIndex((linha) => linha.includes("UDP sim"));
    for (let passo = 0; passo < 6 && !(await tela.quadro()).includes("17 ms"); passo++) {
      await tela.ui.mockMouse.scroll(linhas[y]!.indexOf("UDP sim"), y, "down");
    }
    expect(await tela.quadro()).toContain("17 ms  Lisboa");
    tela.diagnostico.mockResolvedValueOnce({ udp: false, ipv4: false, ipv6: true, upnp: true, pmp: false, pcp: true,
      hardNat: false, captivePortal: true, latencies: [] });
    const repetido = await tela.tecla("n");
    expect(repetido).toMatch(/NAT difícil: não\s+portal cativo: sim/);
    expect(repetido).toContain("relay mais próximo: -");
    expect(repetido).not.toContain("Lisboa");
    expect(await tela.tecla("n")).toContain("tecle n para testar a rede");
    expect(tela.diagnostico).toHaveBeenCalledTimes(3);
  });
});
