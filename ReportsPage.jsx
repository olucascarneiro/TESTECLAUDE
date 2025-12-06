
// src/components/ReportsPage.jsx
import React, { useState } from "react";

import {
  MousePointerClick,
  CalendarRange,
  WalletCards,
  Clock3,
  Users,
  Percent,
} from "lucide-react";

import StatCard from "./StatCard";

// Formata data YYYY-MM-DD para DD/MM/YYYY
function formatDate(dateStr) {
  if (!dateStr) return "-";
  const [year, month, day] = dateStr.split("-");
  if (!year || !month || !day) return dateStr;
  return `${day}/${month}/${year}`;
}

// Formata valor em reais
function formatCurrency(value) {
  const num = Number(value || 0);
  return num.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Faixas de 3 em 3 horas
const HOUR_RANGES = [
  { key: "0_3", label: "0h - 3h", start: 0, end: 3 },
  { key: "3_6", label: "3h - 6h", start: 3, end: 6 },
  { key: "6_9", label: "6h - 9h", start: 6, end: 9 },
  { key: "9_12", label: "9h - 12h", start: 9, end: 12 },
  { key: "12_15", label: "12h - 15h", start: 12, end: 15 },
  { key: "15_18", label: "15h - 18h", start: 15, end: 18 },
  { key: "18_21", label: "18h - 21h", start: 18, end: 21 },
  { key: "21_24", label: "21h - 24h", start: 21, end: 24 },
];

function ReportsPage({ clicksReport, commissionReport }) {
  // ============================================
  // CONTROLE: QUAL RELATÓRIO ESTÁ VISÍVEL
  // ============================================
  const [selectedReport, setSelectedReport] = React.useState("clicks"); // "clicks" | "commissions"
  const isClicksSelected = selectedReport === "clicks";
  const isCommissionsSelected = selectedReport === "commissions";

  // ============================================
  // CLIQUES (usando clicks_service) - DADOS BRUTOS
  // ============================================
  const relClicks = clicksReport?.relatorios || null;
  const geralClicks = relClicks?.geral || null;
  const porDataClicks = relClicks?.por_data || {};

  // ============================================
  // COMISSÕES (analysis_service) - DADOS BRUTOS
  // ============================================
  const relCom = commissionReport?.relatorios || null;
  const geralCom = relCom?.geral || null;
  const porDataCom = relCom?.por_data || {};
  const taxaMediaComissao =
    geralCom?.taxa_media_comissao !== undefined &&
    geralCom?.taxa_media_comissao !== null
      ? Number(geralCom.taxa_media_comissao)
      : null;

  const resumoPedidosGeral = geralCom?.resumo_pedidos || null;


  // ============================================
  // FILTRO GLOBAL DE DATAS (NÍVEL SUPERIOR)
  // ============================================
  const availableDatesClicks = Object.keys(porDataClicks || {}).sort();
  const availableDatesCom = Object.keys(porDataCom || {}).sort();

  // União das datas disponíveis (cliques + comissões)
  const allAvailableDates = Array.from(
    new Set([...availableDatesClicks, ...availableDatesCom])
  ).sort();

  // comRange = período global (vale para cliques E comissões)
  const [comRange, setComRange] = useState(() => {
    if (allAvailableDates.length === 0) {
      return { start: null, end: null };
    }
    return {
      start: allAvailableDates[0],
      end: allAvailableDates[allAvailableDates.length - 1],
    };
  });

  // controla se o calendário está aberto
  const [isComRangeOpen, setIsComRangeOpen] = useState(false);

  // helper para saber se uma data está dentro do range
  const isInRange = (dateKey) => {
    if (!dateKey) return false;
    if (!comRange.start && !comRange.end) return true;
    if (comRange.start && dateKey < comRange.start) return false;
    if (comRange.end && dateKey > comRange.end) return false;
    return true;
  };

  // datas filtradas para cada relatório
  const filteredDatesClicks =
    availableDatesClicks.length > 0
      ? availableDatesClicks.filter(isInRange)
      : [];

  const filteredDatesCom =
    availableDatesCom.length > 0 ? availableDatesCom.filter(isInRange) : [];

  // ============================================
  // RESUMO DE PEDIDOS FILTRADO PELO PERÍODO
  // ============================================
 

  const resumoPedidosCard = (() => {
    // Se não tiver relatório de comissões ou resumo geral, não faz nada
    if (!porDataCom || Object.keys(porDataCom).length === 0 || !resumoPedidosGeral) {
      return resumoPedidosGeral;
    }

    // Usa as datas filtradas pelo range; se não tiver nenhuma, usa todas
    const datasUsadas =
      filteredDatesCom && filteredDatesCom.length > 0
        ? filteredDatesCom
        : Object.keys(porDataCom);

    if (!datasUsadas || datasUsadas.length === 0) {
      return resumoPedidosGeral;
    }

    let somaPedidosValidos = 0;
    let somaPedidosConcluidos = 0;
    let somaPedidosPendentes = 0;
    let somaPedidosCancelados = 0;
    let somaPedidosNaoPagos = 0;
    let somaTotalItensVendidos = 0;
    let somaValorTotalVendas = 0;

    datasUsadas.forEach((dateKey) => {
      const dia = porDataCom[dateKey];
      if (!dia || !dia.resumo) return;
      const r = dia.resumo;

      somaPedidosValidos += Number(r.pedidos_validos ?? 0);
      somaPedidosConcluidos += Number(r.pedidos_concluidos ?? 0);
      somaPedidosPendentes += Number(r.pedidos_pendentes ?? 0);
      somaPedidosCancelados += Number(r.pedidos_cancelados ?? 0);
      somaPedidosNaoPagos += Number(r.pedidos_nao_pagos ?? 0);
      somaTotalItensVendidos += Number(r.total_itens_vendidos ?? 0);
      somaValorTotalVendas += Number(r.valor_total_vendas ?? 0);
    });

    // Se o backend ainda não estiver mandando os campos diários,
    // mantemos o comportamento antigo (resumo geral).
    const exemploDia = porDataCom[datasUsadas[0]];
    const temCamposNovos =
      exemploDia &&
      exemploDia.resumo &&
      (
        exemploDia.resumo.total_itens_vendidos !== undefined ||
        exemploDia.resumo.valor_total_vendas !== undefined ||
        exemploDia.resumo.pedidos_concluidos !== undefined ||
        exemploDia.resumo.pedidos_pendentes !== undefined ||
        exemploDia.resumo.pedidos_nao_pagos !== undefined
      );

    if (!temCamposNovos) {
      return resumoPedidosGeral;
    }

    return {
      pedidos_validos: somaPedidosValidos,
      pedidos_concluidos: somaPedidosConcluidos,
      pedidos_pendentes: somaPedidosPendentes,
      pedidos_cancelados: somaPedidosCancelados,
      pedidos_nao_pagos: somaPedidosNaoPagos,
      total_itens_vendidos: somaTotalItensVendidos,
      valor_total_vendas: somaValorTotalVendas,
    };
  })();

  // ============================================
  // CLIQUES - CÁLCULOS
  // ============================================
  const hasClicksData =
    geralClicks && Object.keys(porDataClicks || {}).length > 0;

  // datas que serão usadas nos cálculos de cliques
  const datasClicksUsadas =
    hasClicksData && availableDatesClicks.length > 0
      ? filteredDatesClicks.length > 0
        ? filteredDatesClicks
        : availableDatesClicks
      : [];

  let totalCliques = 0;
  let diasComDados = 0;
  let mediaCliquesDia = 0;
  let periodoCliques = "";

  if (hasClicksData && datasClicksUsadas.length > 0) {
    // total de cliques apenas das datas selecionadas
    totalCliques = datasClicksUsadas.reduce((acc, dateKey) => {
      const entry = porDataClicks[dateKey] || {};
      return acc + Number(entry.total_cliques || 0);
    }, 0);

    diasComDados = datasClicksUsadas.length;
    mediaCliquesDia =
      diasComDados > 0 ? totalCliques / diasComDados : 0;

    const inicio = datasClicksUsadas[0];
    const fim = datasClicksUsadas[diasComDados - 1];

    periodoCliques =
      inicio === fim
        ? ` (${formatDate(inicio)})`
        : ` (${formatDate(inicio)} a ${formatDate(fim)})`;
  }

  // Canal e região com mais cliques (considerando datas filtradas)
  let canalTotals = {};
  let regiaoTotals = {};

  if (hasClicksData && datasClicksUsadas.length > 0) {
    for (const dateKey of datasClicksUsadas) {
      const entry = porDataClicks[dateKey] || {};
      const porReferenciador = entry.por_referenciador || {};
      const porRegiao = entry.por_regiao || {};

      for (const [refName, count] of Object.entries(porReferenciador)) {
        const safeName = refName || "Não informado";
        canalTotals[safeName] =
          (canalTotals[safeName] || 0) + Number(count || 0);
      }

      for (const [countryName, count] of Object.entries(porRegiao)) {
        const safeName = countryName || "Não informado";
        regiaoTotals[safeName] =
          (regiaoTotals[safeName] || 0) + Number(count || 0);
      }
    }
  }

  let topCanalName = null;
  let topCanalCliques = 0;
  let topCanalPct = 0;

  if (totalCliques > 0 && Object.keys(canalTotals).length > 0) {
    for (const [name, count] of Object.entries(canalTotals)) {
      if (count > topCanalCliques) {
        topCanalCliques = count;
        topCanalName = name;
      }
    }
    topCanalPct = (topCanalCliques / totalCliques) * 100;
  }

  let topRegiaoName = null;
  let topRegiaoCliques = 0;
  let topRegiaoPct = 0;

  if (totalCliques > 0 && Object.keys(regiaoTotals).length > 0) {
    for (const [name, count] of Object.entries(regiaoTotals)) {
      if (count > topRegiaoCliques) {
        topRegiaoCliques = count;
        topRegiaoName = name;
      }
    }
    topRegiaoPct = (topRegiaoCliques / totalCliques) * 100;
  }

  // Datas para montar as tabelas de cliques
  const datasClicksTabela = datasClicksUsadas;

  // Linhas da tabela diária de cliques
  const linhasPorDia =
    hasClicksData && datasClicksTabela.length > 0
      ? datasClicksTabela.map((dateKey) => {
          const entry = porDataClicks[dateKey] || {};
          const totalDia = Number(entry.total_cliques || 0);

          const porRegiao = entry.por_regiao || {};
          const regioes = Object.entries(porRegiao).map(
            ([nome, valor]) => ({
              name: nome || "Não informado",
              count: Number(valor || 0),
            })
          );

          const porReferenciador = entry.por_referenciador || {};
          const referenciadores = Object.entries(
            porReferenciador
          ).map(([nome, valor]) => ({
            name: nome || "Não informado",
            count: Number(valor || 0),
          }));

          const porSubId = entry.por_sub_id || {};
          const subIds = Object.entries(porSubId).map(
            ([nome, valor]) => ({
              name: nome || "Não informado",
              count: Number(valor || 0),
            })
          );

          return {
            dateKey,
            dateLabel: formatDate(dateKey),
            totalDia,
            regioes,
            referenciadores,
            subIds,
          };
        })
      : [];

  // Cliques por faixas de horário, por dia
  const linhasPorDiaHorario =
    hasClicksData && datasClicksTabela.length > 0
      ? datasClicksTabela.map((dateKey) => {
          const entry = porDataClicks[dateKey] || {};
          const porHora =
            entry["por_hora"] ||
            entry["porHora"] ||
            entry["por_horario"] ||
            entry["por_horarios"] ||
            null;

          const ranges = {};
          HOUR_RANGES.forEach((r) => {
            ranges[r.key] = 0;
          });

          if (porHora) {
            for (const [horaRaw, count] of Object.entries(porHora)) {
              const hInt = parseInt(String(horaRaw), 10);
              if (Number.isNaN(hInt)) continue;

              const range = HOUR_RANGES.find(
                (r) => hInt >= r.start && hInt < r.end
              );
              if (!range) continue;

              ranges[range.key] =
                (ranges[range.key] || 0) + Number(count || 0);
            }
          }

          return {
            dateKey,
            dateLabel: formatDate(dateKey),
            ranges,
          };
        })
      : [];

  // ============================================
  // ============================================
  // COMISSÕES - CÁLCULOS
  // ============================================
  const hasComData = geralCom && availableDatesCom.length > 0;

  // datas que serão usadas nos cálculos de comissões
  const datasComUsadas =
    hasComData && availableDatesCom.length > 0
      ? filteredDatesCom.length > 0
        ? filteredDatesCom
        : availableDatesCom
      : [];

  // resumo de pedidos (usar versão filtrada calculada acima)
  const resumoPedidos = resumoPedidosCard || resumoPedidosGeral;

  // Comissão total no período + período analisado
  let comissaoTotal = 0;
  let tempoMedioCliquePedidoHoras = null;
  let periodoComissoes = "";

  if (hasComData) {
    let datas = [];

    if (datasComUsadas.length > 0) {
      datas = [...datasComUsadas];
    } else if (
      Array.isArray(geralCom?.datas_analisadas) &&
      geralCom.datas_analisadas.length > 0
    ) {
      datas = [...geralCom.datas_analisadas];
    } else {
      datas = Object.keys(porDataCom || {});
    }

    datas = datas.filter(Boolean).sort();

    if (datas.length > 0) {
      const inicio = datas[0];
      const fim = datas[datas.length - 1];

      periodoComissoes =
        inicio === fim
          ? ` (${formatDate(inicio)})`
          : ` (${formatDate(inicio)} a ${formatDate(fim)})`;

      // Comissão total = soma da receita_comissao dos dias
      let somaComissao = 0;
      for (const dateKey of datas) {
        const entry = porDataCom[dateKey] || {};
        const resumoDia = entry?.resumo || {};
        const receitaDia = Number(resumoDia.receita_comissao || 0);
        somaComissao += receitaDia;
      }

      comissaoTotal =
        somaComissao ||
        Number(
          geralCom.comissao_total_geral ??
            geralCom.comissao_total ??
            geralCom.comissao_total_rs ??
            0
        );

      // Tempo médio entre clique e pedido (média ponderada, em horas)
      let somaPonderada = 0;
      let totalPesos = 0;

      for (const dateKey of datas) {
        const entry = porDataCom[dateKey] || {};
        const resumoDia = entry?.resumo || {};
        const mediaDias = resumoDia.clique_pedido_media_dias;
        const pedidosValidosDia = Number(
          resumoDia.pedidos_validos || 0
        );

        if (
          mediaDias !== null &&
          mediaDias !== undefined &&
          !Number.isNaN(Number(mediaDias)) &&
          pedidosValidosDia > 0
        ) {
          somaPonderada += Number(mediaDias) * pedidosValidosDia;
          totalPesos += pedidosValidosDia;
        }
      }

      if (totalPesos > 0) {
        const mediaDiasGlobal = somaPonderada / totalPesos;
        tempoMedioCliquePedidoHoras = mediaDiasGlobal * 24;
      }
    } else {
      // fallback para valores gerais
      comissaoTotal = Number(
        geralCom.comissao_total_geral ??
          geralCom.comissao_total ??
          geralCom.comissao_total_rs ??
          0
      );
      const diasGeral =
        geralCom.tempo_medio_clique_pedido ?? geralCom.tempo_medio;
      if (
        diasGeral !== null &&
        diasGeral !== undefined &&
        !Number.isNaN(Number(diasGeral))
      ) {
        tempoMedioCliquePedidoHoras = Number(diasGeral) * 24;
      }
    }
  }

  // Horário de pico das vendas (usando dias filtrados)
  let horaVendaTotals = {};
  if (hasComData && datasComUsadas.length > 0) {
    for (const dateKey of datasComUsadas) {
      const entry = porDataCom[dateKey] || {};
      const picos = entry?.picos_de_receita_por_hora || [];
      for (const pico of picos) {
        const hora = String(pico.hora ?? "Não informado");
        const valorComissao = Number(pico.comissao || 0);
        horaVendaTotals[hora] =
          (horaVendaTotals[hora] || 0) + valorComissao;
      }
    }
  }

  let topHoraVenda = null;
  let topHoraVendaValor = 0;
  let totalReceitaHoras = 0;
  let topHoraVendaPct = 0;

  if (Object.keys(horaVendaTotals).length > 0) {
    for (const [hora, valor] of Object.entries(horaVendaTotals)) {
      totalReceitaHoras += valor;
      if (valor > topHoraVendaValor) {
        topHoraVendaValor = valor;
        topHoraVenda = hora;
      }
    }
    if (totalReceitaHoras > 0 && topHoraVendaValor > 0) {
      topHoraVendaPct =
        (topHoraVendaValor / totalReceitaHoras) * 100;
    }
  }

  // Agrupamentos a partir das quebras diárias (usando período filtrado)
  const mapaTipoCliente = {};
  const mapaCanais = {};
  const mapaCategorias = {};
  const mapaTipoAtribuicao = {};
  const mapaTipoAtribuicaoComissao = {};

  if (hasComData && datasComUsadas.length > 0) {
    for (const dateKey of datasComUsadas) {
      const entry = porDataCom[dateKey] || {};
      const quebras = entry?.quebras || {};

      // Compradores (novo x existente)
      const statusStats = quebras?.por_status_comprador || {};
      for (const [tipo, stats] of Object.entries(statusStats)) {
        const pedidos = Number(stats?.pedidos || 0);
        const chave = tipo || "Não informado";
        mapaTipoCliente[chave] =
          (mapaTipoCliente[chave] || 0) + pedidos;
      }

      // Canais
      const canalStats = quebras?.por_canal || {};
      for (const [canal, stats] of Object.entries(canalStats)) {
        const pedidos = Number(stats?.pedidos || 0);
        const chave = canal || "Não informado";
        mapaCanais[chave] = (mapaCanais[chave] || 0) + pedidos;
      }

      // Categorias
      const categoriaStats = quebras?.por_categoria || {};
      for (const [cat, stats] of Object.entries(categoriaStats)) {
        const pedidos = Number(stats?.pedidos || 0);
        const chave = cat || "Não informado";
        mapaCategorias[chave] =
          (mapaCategorias[chave] || 0) + pedidos;
      }

         // Tipo de atribuição
      const atribStats = quebras?.por_tipo_atribuicao || {};
      for (const [tipoAttr, stats] of Object.entries(atribStats)) {
        const pedidos = Number(stats?.pedidos || 0);
        const comissao = Number(stats?.receita_comissao || 0);
        const chave = tipoAttr || "Não informado";

        mapaTipoAtribuicao[chave] =
          (mapaTipoAtribuicao[chave] || 0) + pedidos;

        mapaTipoAtribuicaoComissao[chave] =
          (mapaTipoAtribuicaoComissao[chave] || 0) + comissao;
      }
    }
  }

  const totalTipoCliente = Object.values(mapaTipoCliente).reduce(
    (acc, v) => acc + Number(v || 0),
    0
  );
  const totalCanais = Object.values(mapaCanais).reduce(
    (acc, v) => acc + Number(v || 0),
    0
  );
  const totalCategorias = Object.values(mapaCategorias).reduce(
    (acc, v) => acc + Number(v || 0),
    0
  );
  const totalTipoAtribuicao = Object.values(
    mapaTipoAtribuicao
  ).reduce((acc, v) => acc + Number(v || 0), 0);

  // Linhas de comissões por dia (mantido para uso futuro)
  const linhasPorDiaCom = hasComData
    ? Object.keys(porDataCom)
        .sort()
        .map((dateKey) => {
          const entry = porDataCom[dateKey] || {};
          const resumo = entry.resumo || {};
          const quebras = entry.quebras || {};

          const pedidos = Number(resumo.pedidos || 0); // linhas = itens vendidos
          const pedidosValidos = Number(resumo.pedidos_validos || 0);
          const pedidosCancelados = Number(
            resumo.pedidos_cancelados || 0
          );
          const receitaDia = Number(
            resumo.receita_comissao || 0
          );
          const comValidos = Number(
            resumo.comissao_pedidos_validos || 0
          );
          const comCancelados = Number(
            resumo.comissao_pedidos_cancelados || 0
          );

          const canais = Object.entries(
            quebras.por_canal || {}
          ).map(([nome, stats]) => ({
            name: nome || "Não informado",
            pedidos: Number(stats.pedidos || 0),
          }));

          const categorias = Object.entries(
            quebras.por_categoria || {}
          ).map(([nome, stats]) => ({
            name: nome || "Não informado",
            pedidos: Number(stats.pedidos || 0),
          }));

          const tiposComprador = Object.entries(
            quebras.por_status_comprador || {}
          ).map(([nome, stats]) => ({
            name: nome || "Não informado",
            pedidos: Number(stats.pedidos || 0),
          }));

          const tiposAtribuicao = Object.entries(
            quebras.por_tipo_atribuicao || {}
          ).map(([nome, stats]) => ({
            name: nome || "Não informado",
            pedidos: Number(stats.pedidos || 0),
          }));

          return {
            dateKey,
            dateLabel: formatDate(dateKey),
            pedidos,
            pedidosValidos,
            pedidosCancelados,
            receitaDia,
            comValidos,
            comCancelados,
            canais,
            categorias,
            tiposComprador,
            tiposAtribuicao,
          };
        })
    : [];

  // Comissão por Sub_id (dados vindos do backend)
  const mapaSubIdCom =
    relCom?.por_sub_id || geralCom?.por_sub_id || {};

  const totalComSubId = Object.values(mapaSubIdCom).reduce(
    (acc, val) => acc + Number(val?.comissao || 0),
    0
  );

   // Tipos de comissão (dados do backend: geralCom.por_tipo_comissao)
  const mapaTipoComissao = {};
  let totalTipoComissao = 0;

  const porTipoComissao = geralCom?.por_tipo_comissao || {};

  for (const [tipo, stats] of Object.entries(porTipoComissao)) {
    const vendas = Number(stats?.vendas || 0);
    const percentVendas =
      stats?.percent_vendas !== undefined && stats?.percent_vendas !== null
        ? Number(stats.percent_vendas)
        : null;
    const chave = tipo || "Não informado";

    mapaTipoComissao[chave] = {
      vendas,
      percent_vendas: percentVendas,
    };
    totalTipoComissao += vendas;
  }

  // ============================================
  // RENDER
  // ============================================
  return (
    <div className="space-y-5">
      {/* Cabeçalho com seletor de relatório e filtro global de datas */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 md:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-base md:text-lg font-semibold text-slate-900">
              {isClicksSelected
                ? "Relatório de cliques"
                : "Relatório de comissões"}
            </h2>
            <p className="mt-1 text-xs md:text-sm text-slate-500 max-w-2xl">
              {isClicksSelected
                ? "Aqui você vê um resumo dos cliques registrados na sua planilha, além de um detalhamento por dia. Use esta visão para entender quais dias tiveram mais tráfego e como os cliques se distribuíram ao longo do tempo."
                : "Aqui você vê um resumo das comissões geradas na planilha de comissões, incluindo valores totais, tempo médio entre clique e pedido, horários de pico, tipos de compradores, canais e categorias."}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            {/* Filtro global de datas */}
            {allAvailableDates.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsComRangeOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs md:text-sm text-slate-700 shadow-sm hover:bg-slate-50"
                >
                  <CalendarRange className="w-4 h-4" />
                  <span>
                    {comRange.start && comRange.end
                      ? comRange.start === comRange.end
                        ? formatDate(comRange.start)
                        : `${formatDate(
                            comRange.start
                          )} a ${formatDate(comRange.end)}`
                      : "Selecionar período"}
                  </span>
                </button>

                {isComRangeOpen && (
                  <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white shadow-lg p-3 z-20">
                    <p className="text-[11px] md:text-xs text-slate-500 mb-2">
                      Escolha a data inicial e final dentro do período
                      disponível.
                    </p>

                    <div className="space-y-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] text-slate-500">
                          Data inicial
                        </label>
                        <input
                          type="date"
                          className="w-full rounded-md border border-slate-200 px-2 py-1 text-xs"
                          min={allAvailableDates[0] || ""}
                          max={
                            allAvailableDates[
                              allAvailableDates.length - 1
                            ] || ""
                          }
                          value={comRange.start || ""}
                          onChange={(e) =>
                            setComRange((prev) => ({
                              ...prev,
                              start: e.target.value || null,
                            }))
                          }
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] text-slate-500">
                          Data final
                        </label>
                        <input
                          type="date"
                          className="w-full rounded-md border border-slate-200 px-2 py-1 text-xs"
                          min={allAvailableDates[0] || ""}
                          max={
                            allAvailableDates[
                              allAvailableDates.length - 1
                            ] || ""
                          }
                          value={comRange.end || ""}
                          onChange={(e) =>
                            setComRange((prev) => ({
                              ...prev,
                              end: e.target.value || null,
                            }))
                          }
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setComRange({
                              start: allAvailableDates[0] || null,
                              end:
                                allAvailableDates[
                                  allAvailableDates.length - 1
                                ] || null,
                            });
                          }}
                          className="text-[11px] px-2 py-1 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          Limpar filtro
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsComRangeOpen(false)}
                          className="text-[11px] px-2 py-1 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          Fechar
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Toggle Cliques / Comissões */}
            <div className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 p-1 text-xs md:text-sm">
              <button
                type="button"
                onClick={() => setSelectedReport("clicks")}
                className={`px-3 py-1 rounded-full transition ${
                  isClicksSelected
                    ? "bg-black text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Cliques
              </button>
              <button
                type="button"
                onClick={() => setSelectedReport("commissions")}
                className={`px-3 py-1 rounded-full transition ${
                  isCommissionsSelected
                    ? "bg-black text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Comissões
              </button>
            </div>
          </div>
        </div>

        {/* Avisos quando não há dados para o relatório selecionado */}
        {isClicksSelected && !hasClicksData && (
          <p className="mt-3 text-xs md:text-sm text-amber-600">
            Nenhuma planilha de cliques foi processada ainda. Envie uma
            planilha de cliques na página{" "}
            <span className="font-semibold">Enviar planilhas</span> para
            visualizar este relatório.
          </p>
        )}

        {isCommissionsSelected && !hasComData && (
          <p className="mt-3 text-xs md:text-sm text-amber-600">
            Nenhuma planilha de comissões foi processada ainda. Envie uma
            planilha de comissões na página{" "}
            <span className="font-semibold">Enviar planilhas</span> para
            visualizar este relatório.
          </p>
        )}
      </div>

      {/* ============================================
          BLOCO: CLIQUES (MOSTRADO QUANDO SELECIONADO)
      ============================================ */}
      {isClicksSelected && hasClicksData && (
        <>
          {/* Resumo geral de cliques */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            <StatCard
              title={`Total de cliques no período${periodoCliques}`}
              value={totalCliques.toLocaleString("pt-BR")}
              description="Soma de todos os cliques registrados na planilha de cliques."
              icon={MousePointerClick}
            />

            <StatCard
              title="Média de cliques por dia"
              value={mediaCliquesDia.toLocaleString("pt-BR", {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
              description={
                diasComDados > 0
                  ? `Considerando ${diasComDados} dia(s) com cliques registrados.`
                  : "Nenhum dia com cliques registrados."
              }
              icon={CalendarRange}
            />

            <StatCard
              title="Canal com mais cliques"
              value={topCanalName || "—"}
              description={
                topCanalName
                  ? `Representa ${topCanalPct.toLocaleString("pt-BR", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}% de todos os cliques.`
                  : "Nenhum canal identificado na planilha."
              }
            />

            <StatCard
              title="Região com mais cliques"
              value={topRegiaoName || "—"}
              description={
                topRegiaoName
                  ? `Representa ${topRegiaoPct.toLocaleString("pt-BR", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}% de todos os cliques.`
                  : "Nenhuma região identificada na planilha."
              }
            />
          </div>

          {/* Tabela de cliques por dia */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 md:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm md:text-base font-semibold text-slate-900">
                  Cliques por dia
                </h3>
                <p className="text-[11px] md:text-xs text-slate-500">
                  Distribuição diária dos cliques, detalhando países,
                  canais (referenciadores) e Sub_ids.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs md:text-sm">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="py-2 pr-4 font-medium text-slate-500">
                      Data
                    </th>
                    <th className="py-2 pr-4 font-medium text-slate-500">
                      Cliques
                    </th>
                    <th className="py-2 pr-4 font-medium text-slate-500">
                      Regiões (país • cliques)
                    </th>
                    <th className="py-2 pr-4 font-medium text-slate-500">
                      Referenciadores (canal • cliques)
                    </th>
                    <th className="py-2 pr-4 font-medium text-slate-500">
                      Sub_ids (id • cliques)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {linhasPorDia.map((linha) => (
                    <tr
                      key={linha.dateKey}
                      className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors align-top"
                    >
                      <td className="py-2 pr-4 text-slate-800">
                        {linha.dateLabel}
                      </td>
                      <td className="py-2 pr-4 text-slate-800">
                        {linha.totalDia.toLocaleString("pt-BR")}
                      </td>

                      {/* Regiões detalhadas */}
                      <td className="py-2 pr-4 text-slate-700">
                        {linha.regioes.length > 0 ? (
                          <div className="space-y-0.5">
                            {linha.regioes.map((r) => (
                              <div
                                key={r.name}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="truncate max-w-[120px] md:max-w-[160px]">
                                  {r.name}
                                </span>
                                <span className="tabular-nums">
                                  {r.count.toLocaleString("pt-BR")}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Referenciadores detalhados */}
                      <td className="py-2 pr-4 text-slate-700">
                        {linha.referenciadores.length > 0 ? (
                          <div className="space-y-0.5">
                            {linha.referenciadores.map((r) => (
                              <div
                                key={r.name}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="truncate max-w-[120px] md:max-w-[160px]">
                                  {r.name}
                                </span>
                                <span className="tabular-nums">
                                  {r.count.toLocaleString("pt-BR")}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Sub_ids detalhados */}
                      <td className="py-2 pr-4 text-slate-700">
                        {linha.subIds.length > 0 ? (
                          <div className="space-y-0.5">
                            {linha.subIds.map((s) => (
                              <div
                                key={s.name}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="truncate max-w-[120px] md:max-w-[160px]">
                                  {s.name}
                                </span>
                                <span className="tabular-nums">
                                  {s.count.toLocaleString("pt-BR")}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}

                  {linhasPorDia.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-3 text-center text-[11px] md:text-xs text-slate-500"
                      >
                        Nenhum dado diário de cliques encontrado no
                        período analisado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tabela de cliques por faixa de horário, por dia */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 md:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm md:text-base font-semibold text-slate-900">
                  Cliques por faixa de horário
                </h3>
                <p className="text-[11px] md:text-xs text-slate-500">
                  Total de cliques agrupados em faixas de 3 em 3 horas,
                  detalhado por dia. Útil para entender em quais horários
                  cada dia teve mais cliques.
                </p>
              </div>
            </div>

            {linhasPorDiaHorario.length === 0 ? (
              <p className="text-[11px] md:text-xs text-slate-500">
                Nenhuma informação de horários foi encontrada na planilha
                de cliques. Verifique se a coluna de horário está sendo
                processada no backend.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-xs md:text-sm">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="py-2 pr-4 font-medium text-slate-500">
                        Data
                      </th>
                      {HOUR_RANGES.map((r) => (
                        <th
                          key={r.key}
                          className="py-2 pr-4 font-medium text-slate-500"
                        >
                          {r.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {linhasPorDiaHorario.map((linha) => (
                      <tr
                        key={linha.dateKey}
                        className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors"
                      >
                        <td className="py-2 pr-4 text-slate-800">
                          {linha.dateLabel}
                        </td>
                        {HOUR_RANGES.map((r) => {
                          const count = linha.ranges[r.key] || 0;
                          return (
                            <td
                              key={r.key}
                              className="py-2 pr-4 text-slate-800"
                            >
                              {count > 0
                                ? count.toLocaleString("pt-BR")
                                : "—"}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* ============================================
          BLOCO: COMISSÕES (MOSTRADO QUANDO SELECIONADO)
      ============================================ */}
      {isCommissionsSelected && hasComData && (
        <>
          {/* Cards de resumo de comissões */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            <StatCard
              title={`Comissão total no período${periodoComissoes}`}
              value={formatCurrency(comissaoTotal)}
              description="Soma de todas as comissões válidas registradas na planilha."
              icon={WalletCards}
            />

            <StatCard
              title="Tempo médio entre clique e pedido"
              value={
                tempoMedioCliquePedidoHoras !== null
                  ? `${tempoMedioCliquePedidoHoras.toLocaleString(
                      "pt-BR",
                      {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      }
                    )} H`
                  : "—"
              }
              description={
                tempoMedioCliquePedidoHoras !== null
                  ? "Diferença média, em horas, entre o momento do clique e a confirmação do pedido (ponderada pelo número de pedidos de cada dia)."
                  : "Nenhuma informação de tempo médio encontrada."
              }
              icon={Clock3}
            />

            <StatCard
              title="Horário de pico das vendas"
              value={
                topHoraVenda !== null && topHoraVenda !== undefined
                  ? `${String(topHoraVenda).padStart(2, "0")}H`
                  : "—"
              }
              description={
                topHoraVenda
                  ? `Horário com maior receita de comissão, somando todos os dias (${topHoraVendaPct.toLocaleString(
                      "pt-BR",
                      {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      }
                    )}% da receita com horário conhecido).`
                  : "Nenhuma informação de horários de pedido encontrada."
              }
            />

             <StatCard
              title="Taxa média de comissão"
              value={
                taxaMediaComissao !== null
                  ? `${taxaMediaComissao.toLocaleString("pt-BR", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}%`
                  : "—"
              }
              description="Relação entre o total de comissões recebidas e o valor total das vendas válidas."
              icon={Percent}
            />
          </div>

          {resumoPedidos && (
            <div className="mt-4 rounded-2xl bg-white border border-slate-200 p-4 md:p-5 shadow-sm">
              <h3 className="text-sm md:text-base font-semibold text-slate-900 mb-1">
                Resumo de pedidos   
              </h3>
              <p className="text-[11px] md:text-xs text-slate-500 mb-3">
                Visão geral de pedidos válidos, cancelados, valor total em
                vendas e itens vendidos no período analisado.
              </p>

               <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3 text-xs md:text-sm">

                {/* 1. Pedidos válidos (Concluídos + pendentes) */}
                <div>
                  <div className="text-[11px] md:text-xs text-slate-500">
                    Pedidos válidos
                  </div>
                  <div className="text-sm md:text-base font-semibold text-slate-900">
                    {Number(resumoPedidos.pedidos_validos || 0).toLocaleString(
                      "pt-BR"
                    )}
                  </div>
                </div>

                {/* 2. Pedidos concluídos */}
                <div>
                  <div className="text-[11px] md:text-xs text-slate-500">
                    Pedidos concluídos
                  </div>
                  <div className="text-sm md:text-base font-semibold text-slate-900">
                    {Number(
                      resumoPedidos.pedidos_concluidos || 0
                    ).toLocaleString("pt-BR")}
                  </div>
                </div>

                {/* 3. Pedidos pendentes */}
                <div>
                  <div className="text-[11px] md:text-xs text-slate-500">
                    Pedidos pendentes
                  </div>
                  <div className="text-sm md:text-base font-semibold text-slate-900">
                    {Number(
                      resumoPedidos.pedidos_pendentes || 0
                    ).toLocaleString("pt-BR")}
                  </div>
                </div>

                {/* 4. Pedidos cancelados */}
                <div>
                  <div className="text-[11px] md:text-xs text-slate-500">
                    Pedidos cancelados
                  </div>
                  <div className="text-sm md:text-base font-semibold text-slate-900">
                    {Number(
                      resumoPedidos.pedidos_cancelados || 0
                    ).toLocaleString("pt-BR")}
                  </div>
                </div>

                {/* 5. Pedidos não pagos */}
                <div>
                  <div className="text-[11px] md:text-xs text-slate-500">
                    Pedidos não pagos
                  </div>
                  <div className="text-sm md:text-base font-semibold text-slate-900">
                    {Number(
                      resumoPedidos.pedidos_nao_pagos || 0
                    ).toLocaleString("pt-BR")}
                  </div>
                </div>

                {/* 6. Total de itens vendidos */}
                <div>
                  <div className="text-[11px] md:text-xs text-slate-500">
                    Total de itens vendidos
                  </div>
                  <div className="text-sm md:text-base font-semibold text-slate-900">
                    {Number(
                      resumoPedidos.total_itens_vendidos || 0
                    ).toLocaleString("pt-BR")}
                  </div>
                </div>

                {/* 7. Valor total em vendas */}
                <div>
                  <div className="text-[11px] md:text-xs text-slate-500">
                    Valor total em vendas
                  </div>
                  <div className="text-sm md:text-base font-semibold text-slate-900">
                    {formatCurrency(resumoPedidos.valor_total_vendas || 0)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Comissão por Sub_id + Tipos (placeholder até o backend entregar) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Comissão por Sub_id */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 md:p-5 shadow-sm">
              <h3 className="text-sm md:text-base font-semibold text-slate-900 mb-1">
                Comissão por Sub_id
              </h3>
              <p className="text-[11px] md:text-xs text-slate-500 mb-3">
                Soma das comissões e quantidade de itens por Sub_id, útil
                para avaliar campanhas e links específicos.
              </p>
              {Object.keys(mapaSubIdCom).length === 0 ? (
                <p className="text-[11px] md:text-xs text-slate-500">
                  Nenhuma informação de Sub_id foi encontrada na planilha
                  de comissões.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-64">
                  <table className="min-w-full text-left text-xs md:text-sm">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          Sub_id
                        </th>
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          Itens
                        </th>
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          Comissão
                        </th>
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          % da comissão total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(mapaSubIdCom).map(([sub, info]) => {
                        const vNum = Number(info?.comissao || 0);
                        const itens = Number(info?.itens || 0);
                        const pct =
                          totalComSubId > 0 ? (vNum / totalComSubId) * 100 : 0;

                        return (
                          <tr
                            key={sub}
                            className="border-b border-slate-50"
                          >
                            <td className="py-2 pr-4 text-slate-800 truncate max-w-[140px]">
                              {sub || "Não informado"}
                            </td>
                            <td className="py-2 pr-4 text-slate-800">
                              {itens.toLocaleString("pt-BR")}
                            </td>
                            <td className="py-2 pr-4 text-slate-800">
                              {formatCurrency(vNum)}
                            </td>
                            <td className="py-2 pr-4 text-slate-700">
                              {pct.toLocaleString("pt-BR", {
                                minimumFractionDigits: 1,
                                maximumFractionDigits: 1,
                              })}
                              %
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Tipos de comissão e atribuição */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 md:p-5 shadow-sm space-y-4">
              <div>
                <h3 className="text-sm md:text-base font-semibold text-slate-900 mb-1">
                  Tipos de comissão
                </h3>
                <p className="text-[11px] md:text-xs text-slate-500 mb-2">
                  Distribuição dos pedidos por tipo de comissão configurada
                  (quando disponível). Esta informação ainda não está
                  sendo agregada pelo backend.
                </p>

                {Object.keys(mapaTipoComissao).length === 0 ? (
                  <p className="text-[11px] md:text-xs text-slate-500">
                    Nenhuma informação de tipo de comissão foi encontrada
                    (verifique se a coluna "Offer Type" está presente na
                    planilha).
                  </p>
                ) : (
                  <div className="overflow-x-auto max-h-40 mb-2">
                    <table className="min-w-full text-left text-xs md:text-sm">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th className="py-2 pr-4 font-medium text-slate-500">
                            Tipo de comissão
                          </th>
                          <th className="py-2 pr-4 font-medium text-slate-500">
                            Vendas
                          </th>
                          <th className="py-2 pr-4 font-medium text-slate-500">
                            % do faturamento
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(mapaTipoComissao).map(
                          ([tipo, stats]) => {
                            const vendas = Number(stats?.vendas || 0);
                            let pct =
                              stats?.percent_vendas !== null &&
                              stats?.percent_vendas !== undefined
                                ? Number(stats.percent_vendas)
                                : totalTipoComissao > 0
                                ? (vendas / totalTipoComissao) * 100
                                : 0;

                            return (
                              <tr
                                key={tipo}
                                className="border-b border-slate-50"
                              >
                                <td className="py-2 pr-4 text-slate-800 truncate max-w-[140px]">
                                  {tipo}
                                </td>
                                <td className="py-2 pr-4 text-slate-800">
                                  {formatCurrency(vendas)}
                                </td>
                                <td className="py-2 pr-4 text-slate-700">
                                  {pct.toLocaleString("pt-BR", {
                                    minimumFractionDigits: 1,
                                    maximumFractionDigits: 1,
                                  })}
                                  %
                                </td>
                              </tr>
                            );
                          }
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm md:text-base font-semibold text-slate-900 mb-1">
                  Tipo de atribuição
                </h3>
                <p className="text-[11px] md:text-xs text-slate-500 mb-2">
                  Como a Shopee atribuiu a comissão (por exemplo, tipo de
                  atribuição configurado no relatório).
                </p>

                {Object.keys(mapaTipoAtribuicao).length === 0 ? (
                  <p className="text-[11px] md:text-xs text-slate-500">
                    Nenhuma informação de tipo de atribuição foi
                    encontrada nas quebras diárias.
                  </p>
                ) : (
                  <div className="overflow-x-auto max-h-40">
                    <table className="min-w-full text-left text-xs md:text-sm">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th className="py-2 pr-4 font-medium text-slate-500">
                            Tipo de atribuição
                          </th>
                          <th className="py-2 pr-4 font-medium text-slate-500">
                            Pedidos
                          </th>
                          <th className="py-2 pr-4 font-medium text-slate-500">
                            Comissão
                          </th>
                          <th className="py-2 pr-4 font-medium text-slate-500">
                            %
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(mapaTipoAtribuicao).map(
                          ([tipo, qtd]) => {
                            const qNum = Number(qtd || 0);
                            const pct =
                              totalTipoAtribuicao > 0
                                ? (qNum / totalTipoAtribuicao) * 100
                                : 0;
                            const comissao = Number(
                              mapaTipoAtribuicaoComissao[tipo] || 0
                            );

                            return (
                              <tr
                                key={tipo}
                                className="border-b border-slate-50"
                              >
                                <td className="py-2 pr-4 text-slate-800 truncate max-w-[140px]">
                                  {tipo || "Não informado"}
                                </td>
                                <td className="py-2 pr-4 text-slate-800">
                                  {qNum.toLocaleString("pt-BR")}
                                </td>
                                <td className="py-2 pr-4 text-slate-800">
                                  {formatCurrency(comissao)}
                                </td>
                                <td className="py-2 pr-4 text-slate-700">
                                  {pct.toLocaleString("pt-BR", {
                                    minimumFractionDigits: 1,
                                    maximumFractionDigits: 1,
                                  })}
                                  %
                                </td>
                              </tr>
                            );
                          }
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Compradores, canais e categorias */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Compradores: novos x antigos */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 md:p-5 shadow-sm">
              <h3 className="text-sm md:text-base font-semibold text-slate-900 mb-1">
                Compradores: novos x antigos
              </h3>
              <p className="text-[11px] md:text-xs text-slate-500 mb-3">
                Distribuição dos pedidos entre compradores novos e
                recorrentes (quando informado pela Shopee).
              </p>

              {Object.keys(mapaTipoCliente).length === 0 ? (
                <p className="text-[11px] md:text-xs text-slate-500">
                  Nenhuma informação sobre tipo de comprador foi
                  encontrada nas quebras diárias.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-48">
                  <table className="min-w-full text-left text-xs md:text-sm">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          Tipo de comprador
                        </th>
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          Pedidos
                        </th>
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          %
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(mapaTipoCliente).map(
                        ([tipo, qtd]) => {
                          const qNum = Number(qtd || 0);
                          const pct =
                            totalTipoCliente > 0
                              ? (qNum / totalTipoCliente) *
                                100
                              : 0;
                          return (
                            <tr
                              key={tipo}
                              className="border-b border-slate-50"
                            >
                              <td className="py-2 pr-4 text-slate-800 truncate max-w-[140px]">
                                {tipo || "Não informado"}
                              </td>
                              <td className="py-2 pr-4 text-slate-800">
                                {qNum.toLocaleString("pt-BR")}
                              </td>
                              <td className="py-2 pr-4 text-slate-700">
                                {pct.toLocaleString("pt-BR", {
                                  minimumFractionDigits: 1,
                                  maximumFractionDigits: 1,
                                })}
                                %
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Canais */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 md:p-5 shadow-sm">
              <h3 className="text-sm md:text-base font-semibold text-slate-900 mb-1">
                Canais das vendas
              </h3>
              <p className="text-[11px] md:text-xs text-slate-500 mb-3">
                Canais ou origens das vendas que geraram comissões
                (quando informados nas quebras diárias).
              </p>

              {Object.keys(mapaCanais).length === 0 ? (
                <p className="text-[11px] md:text-xs text-slate-500">
                  Nenhuma informação de canais foi encontrada.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-48">
                  <table className="min-w-full text-left text-xs md:text-sm">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          Canal
                        </th>
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          Pedidos
                        </th>
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          %
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(mapaCanais).map(([canal, qtd]) => {
                        const qNum = Number(qtd || 0);
                        const pct =
                          totalCanais > 0
                            ? (qNum / totalCanais) * 100
                            : 0;
                        return (
                          <tr
                            key={canal}
                            className="border-b border-slate-50"
                          >
                            <td className="py-2 pr-4 text-slate-800 truncate max-w-[140px]">
                              {canal || "Não informado"}
                            </td>
                            <td className="py-2 pr-4 text-slate-800">
                              {qNum.toLocaleString("pt-BR")}
                            </td>
                            <td className="py-2 pr-4 text-slate-700">
                              {pct.toLocaleString("pt-BR", {
                                minimumFractionDigits: 1,
                                maximumFractionDigits: 1,
                              })}
                              %
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Categorias */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 md:p-5 shadow-sm">
              <h3 className="text-sm md:text-base font-semibold text-slate-900 mb-1">
                Categorias dos produtos
              </h3>
              <p className="text-[11px] md:text-xs text-slate-500 mb-3">
                Principais categorias de produtos que geraram comissão,
                conforme informado nas quebras diárias.
              </p>

              {Object.keys(mapaCategorias).length === 0 ? (
                <p className="text-[11px] md:text-xs text-slate-500">
                  Nenhuma informação de categorias foi encontrada.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-48">
                  <table className="min-w-full text-left text-xs md:text-sm">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          Categoria
                        </th>
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          Pedidos
                        </th>
                        <th className="py-2 pr-4 font-medium text-slate-500">
                          %
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(mapaCategorias).map(
                        ([cat, qtd]) => {
                          const qNum = Number(qtd || 0);
                          const pct =
                            totalCategorias > 0
                              ? (qNum / totalCategorias) *
                                100
                              : 0;
                          return (
                            <tr
                              key={cat}
                              className="border-b border-slate-50"
                            >
                              <td className="py-2 pr-4 text-slate-800 truncate max-w-[140px]">
                                {cat || "Não informado"}
                              </td>
                              <td className="py-2 pr-4 text-slate-800">
                                {qNum.toLocaleString("pt-BR")}
                              </td>
                              <td className="py-2 pr-4 text-slate-700">
                                {pct.toLocaleString("pt-BR", {
                                  minimumFractionDigits: 1,
                                  maximumFractionDigits: 1,
                                })}
                                %
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
          {/* Tabela de comissões por dia no final (mantida para uso futuro) */}
        </>
      )}
    </div>
  );
}

export default ReportsPage;
