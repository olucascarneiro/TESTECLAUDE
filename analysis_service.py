import pandas as pd
import numpy as np
import unicodedata
import re
from typing import Optional, Tuple, Dict, Any


# =========================
# Helpers de normalização e busca de colunas
# =========================

def _normalize(text: str) -> str:
    """
    Normaliza o texto para facilitar a detecção de colunas:
    - minúsculo
    - sem acentos
    - remove tudo que não for letra/número
    """
    text = unicodedata.normalize("NFKD", str(text))
    text = text.encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^a-z0-9]", "", text.lower())
    return text


def _find_column(df: pd.DataFrame, patterns: list[str]) -> Optional[str]:
    """
    Procura no df uma coluna cujo nome normalizado contenha
    qualquer um dos padrões em `patterns`.
    """
    norm_cols = {col: _normalize(col) for col in df.columns}
    for col, norm in norm_cols.items():
        for pat in patterns:
            if pat in norm:
                return col
    return None


# =========================
# Leitura da planilha
# =========================

def carregar_planilha(file_obj) -> pd.DataFrame:
    """
    Lê o arquivo enviado (CSV ou XLSX) e devolve um DataFrame do pandas.
    PRIORIDADE para CSV com sep="," (como a própria Shopee exporta).
    """
    file_obj.seek(0)
    data = file_obj.read()

    # tenta utf-8, se falhar tenta latin1
    for enc in ["utf-8", "latin1"]:
        try:
            text = data.decode(enc)
            from io import StringIO
            df = pd.read_csv(StringIO(text), sep=",")
            return df
        except Exception:
            continue

    # fallback: tentar excel
    file_obj.seek(0)
    try:
        df = pd.read_excel(file_obj)
        return df
    except Exception:
        # última tentativa: ler como CSV simples bruto
        from io import StringIO
        df = pd.read_csv(StringIO(data.decode(errors="ignore")), sep=",")
        return df


# =========================
# Conversão de números e datas
# =========================

def to_num(value) -> float:
    """
    Converte strings como:
    - 'R$ 1.234,56'
    - '1.234,56'
    - '123,45'
    - '1234.56'
    em float.
    Se não conseguir, retorna NaN.
    """
    if pd.isna(value):
        return np.nan

    s = str(value).strip()

    if s == "":
        return np.nan

    # remove símbolos monetários e %
    s = s.replace("R$", "").replace("%", "").replace(" ", "")

    # se tiver ponto e vírgula -> ponto é milhar, vírgula é decimal
    if "." in s and "," in s:
        s = s.replace(".", "").replace(",", ".")
    # se tiver só vírgula -> vírgula é decimal
    elif "," in s:
        s = s.replace(",", ".")

    try:
        return float(s)
    except Exception:
        return np.nan


def parse_datetime_series(series: pd.Series) -> pd.Series:
    """
    Converte uma série para datetime.
    Hoje a planilha da Shopee está vindo no formato MM/DD/YYYY,
    então NÃO vamos usar dayfirst=True.
    """
    if series is None:
        return pd.Series([pd.NaT] * len(series))

    # Shopee exporta datas no padrão MM/DD/YYYY
    return pd.to_datetime(
        series,
        errors="coerce",
        dayfirst=False,  # <--- AQUI É A MUDANÇA
        infer_datetime_format=True,
    )


def detectar_centavos(series: pd.Series) -> bool:
    """
    Heurística para saber se uma coluna em R$ na verdade está em centavos.
    Regras:
    - Considera apenas valores não nulos e > 0
    - Se mais de 80% forem inteiros (sem casas decimais)
    - E a mediana for > 50
    => assume que está em centavos
    """
    if series is None:
        return False

    valores = pd.to_numeric(series, errors="coerce")
    valores = valores.dropna()
    valores = valores[valores > 0]

    if len(valores) == 0:
        return False

    # proporção de inteiros
    fracao = np.abs(valores - np.round(valores))
    proporcao_inteiros = (fracao < 1e-9).mean()

    mediana = np.median(valores)

    if proporcao_inteiros > 0.8 and mediana > 50:
        return True
    return False


# =========================
# Preparar dados: mapear colunas, converter números, datas
# =========================

def preparar_dados(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Optional[str]], Dict[str, Any]]:
    """
    - Detecta colunas com base em nomes aproximados
    - Converte números
    - Converte datas
    - Gera colunas auxiliares (data, hora, dias clique->pedido, CAMP1, etc.)
    - Aplica detecção de centavos nas colunas em R$
    Retorna: df preparado, colunas_detectadas, diagnostico_tecnico_global
    """

    # ==== MAPEAMENTO DE COLUNAS (por "contém no nome") ====

    col_valor_compra = _find_column(df, ["valordecompra", "valordecompraR".lower(), "valorcompra"])
    col_taxa_shopee = _find_column(df, ["taxadecomissaoshopeedoitem", "taxacomissaoshopee", "taxacomissaodoitem"])
    col_taxa_marca = _find_column(df, ["taxadecomissaodovendedordoitem", "taxacomissaodovendedor", "taxacomissaomarca"])
    col_comissao_shopee_rs = _find_column(df, ["comissaodoitemdashopee", "comissaodoitemdashopeers", "comissaoshopee"])
    col_comissao_marca_rs = _find_column(df, ["comissaodoitemdamarca", "comissaomarca"])

    col_horario_pedido = _find_column(df, ["horariodopedido", "datahorapedido"])
    col_tempo_cliques = _find_column(df, ["tempodoscliques", "tempodeclique", "horariodoclique"])

    # Sub_ids
    sub_cols = [c for c in df.columns if _normalize(c).startswith("sub_id") or _normalize(c).startswith("subid")]

    # Outros campos opcionais
    col_canal = _find_column(df, ["canal", "canaldevendas", "origemdevenda", "plataformadopedido"])
    col_categoria = _find_column(df, ["categoriaglobal", "categorial1", "categoria"])
    col_status_comprador = _find_column(df, ["statusdocomprador", "statuscomprador"])
    col_tipo_atribuicao = _find_column(df, ["tipodeatribuicao", "tipoatribuicao"])
    col_status_pedido = _find_column(df, ["statusdopedido", "statuspedido", "status", "situacaodopedido"])

    col_status_comprador = _find_column(df, ["statusdocomprador", "statuscomprador"])
    col_tipo_atribuicao = _find_column(df, ["tipodeatribuicao", "tipoatribuicao"])
    col_status_pedido = _find_column(df, ["statusdopedido", "statuspedido", "status", "situacaodopedido"])

    # NOVO: Status do item do afiliado (coluna AL) e Notas do item (coluna AM)
    col_status_item_afiliado = _find_column(
        df,
        [
            "statusdoitemdoafiliado",
            "status do item do afiliado",
            "statusdoitemafiliado",
            "statusitemafiliado",
            "statusdoitem",
        ],
    )
    col_notas_item = _find_column(df, ["notasdoitem", "notas do item"])

    # NOVO: tipo de comissão (Offer Type), ID do pedido e ID do pagamento
    col_offer_type = _find_column(df, ["offertype", "offer type"])
    col_payment_id = _find_column(df, ["iddopagamento", "id do pagamento", "idpagamento", "paymentid"])
    col_order_id = _find_column(df, ["iddopedido", "id do pedido", "pedidoid", "orderid"])

      # NOVO: tipo de comissão (Offer Type), ID do pedido e ID do pagamento
    col_offer_type = _find_column(df, ["offertype", "offer type"])
    col_payment_id = _find_column(df, ["iddopagamento", "id do pagamento", "idpagamento", "paymentid"])
    col_order_id = _find_column(df, ["iddopedido", "id do pedido", "pedidoid", "orderid"])

    col_qtd = _find_column(df, ["qtd", "quantidade", "qtditem", "qtde", "quantity"])

    colunas_detectadas = {
        "valor_compra": col_valor_compra,
        "taxa_shopee": col_taxa_shopee,
        "taxa_marca": col_taxa_marca,
        "comissao_shopee_rs": col_comissao_shopee_rs,
        "comissao_marca_rs": col_comissao_marca_rs,
        "horario_pedido": col_horario_pedido,
        "tempo_cliques": col_tempo_cliques,
        "sub_ids": sub_cols,
        "canal": col_canal,
        "categoria": col_categoria,
        "status_comprador": col_status_comprador,
        "tipo_atribuicao": col_tipo_atribuicao,
        "status_pedido": col_status_pedido,
        "status_item_afiliado": col_status_item_afiliado,  # NOVO
        "notas_item": col_notas_item,                      # NOVO
        "offer_type": col_offer_type,
        "payment_id": col_payment_id,
        "order_id": col_order_id,  # NOVO
        "qtd": col_qtd,  # NOVO: coluna de quantidade
    }

    # ==== CONVERTER NÚMEROS ====

    num_cols = []

    for col in [
        col_valor_compra,
        col_taxa_shopee,
        col_taxa_marca,
        col_comissao_shopee_rs,
        col_comissao_marca_rs,
    ]:
        if col and col in df.columns:
            df[col] = df[col].apply(to_num)
            num_cols.append(col)

    # ==== DETECÇÃO DE CENTAVOS NAS COMISSÕES EM R$ ====

    diagnostico = {
        "centavos_comissao_shopee": False,
        "centavos_comissao_marca": False,
    }

    if col_comissao_shopee_rs and col_comissao_shopee_rs in df.columns:
        if detectar_centavos(df[col_comissao_shopee_rs]):
            df[col_comissao_shopee_rs] = df[col_comissao_shopee_rs] / 100.0
            diagnostico["centavos_comissao_shopee"] = True

    if col_comissao_marca_rs and col_comissao_marca_rs in df.columns:
        if detectar_centavos(df[col_comissao_marca_rs]):
            df[col_comissao_marca_rs] = df[col_comissao_marca_rs] / 100.0
            diagnostico["centavos_comissao_marca"] = True

    # ==== CONVERTER DATAS ====

    if col_horario_pedido and col_horario_pedido in df.columns:
        df["_dt_pedido"] = parse_datetime_series(df[col_horario_pedido])
        df["data_pedido"] = df["_dt_pedido"].dt.date
        df["hora_pedido"] = df["_dt_pedido"].dt.hour
    else:
        df["_dt_pedido"] = pd.NaT
        df["data_pedido"] = pd.NaT
        df["hora_pedido"] = np.nan

    if col_tempo_cliques and col_tempo_cliques in df.columns:
        df["_dt_clique"] = parse_datetime_series(df[col_tempo_cliques])
    else:
        df["_dt_clique"] = pd.NaT

    # days_click_to_order
    if "_dt_pedido" in df.columns and "_dt_clique" in df.columns:
        delta = (df["_dt_pedido"] - df["_dt_clique"]).dt.total_seconds() / 86400.0
        df["days_click_to_order"] = delta
    else:
        df["days_click_to_order"] = np.nan

    # ==== FLAG CAMP1 ====

    if sub_cols:
        df["is_CAMP1"] = df[sub_cols].astype(str).apply(
            lambda row: any(str(v).upper() == "CAMP1" for v in row.values),
            axis=1,
        )
    else:
        df["is_CAMP1"] = False

    # ==== STATUS / ITENS CANCELADOS ====
    # Regra: se existir "Status do item do afiliado", usamos ele como base.
    # Caso contrário, caímos no fallback antigo usando "Status do Pedido".

    is_cancelado = pd.Series(False, index=df.index)

    # 1ª prioridade: coluna "Status do item do afiliado" (AL)
    if col_status_item_afiliado and col_status_item_afiliado in df.columns:
        status_item_norm = df[col_status_item_afiliado].astype(str).str.lower()

        # Considera cancelado sempre que houver "cancelado" no texto
        # (ex.: "Cancelado", "Item cancelado", etc.)
        is_cancelado = status_item_norm.str.contains("cancelado")

    # 2ª prioridade: fallback para "Status do Pedido" (como era antes)
    elif col_status_pedido and col_status_pedido in df.columns:
        status_norm = df[col_status_pedido].astype(str).str.lower()

        padroes_cancelado = [
            "cancel",   # cancelado, cancelled
            "reembols", # reembolso
            "refund",
            "devolv",
            "return",
            "falha",
            "failed",
        ]

        for pad in padroes_cancelado:
            is_cancelado = is_cancelado | status_norm.str.contains(pad)

    # Se não tiver nenhuma das colunas, tudo é "não cancelado" por padrão
    df["is_cancelado"] = is_cancelado
    df["is_valido"] = ~is_cancelado

    # ==== CAMPOS DERIVADOS ADICIONAIS (tipo de comissão e ID do pagamento) ====
    if col_offer_type and col_offer_type in df.columns:
        df["offer_type"] = df[col_offer_type].astype(str).str.strip()
    else:
        df["offer_type"] = np.nan

    if col_payment_id and col_payment_id in df.columns:
        df["payment_id"] = df[col_payment_id].astype(str).str.strip()
    else:
        df["payment_id"] = np.nan
    # NOVO: ID do pedido (para contagem de pedidos) não tirei o return. fiquei em dúvida.
    if col_order_id and col_order_id in df.columns:
        df["order_id"] = df[col_order_id].astype(str).str.strip()
    else:
        df["order_id"] = np.nan
    

    return df, colunas_detectadas, diagnostico


# =========================
# Cálculo das comissões linha a linha
# =========================

def calcular_comissoes(df: pd.DataFrame, colunas: Dict[str, Optional[str]]) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    NOVA LÓGICA DE CÁLCULO (simplificada e alinhada com o que você observou na planilha):

    - NÃO usamos mais as colunas de comissão em R$ da Shopee para o valor final.
    - Só usamos:
        * Valor de Compra(R$)                 -> base do cálculo
        * Taxa de comissão Shopee do item     -> sempre entra no cálculo
        * Taxa de comissão do vendedor do item-> só entra se Comissão do Item da Marca(R$) != 0
        * Comissão do Item da Marca(R$)       -> APENAS como flag (zerado ou não)

    Fórmula:
        comissao_shopee = valor * (taxa_shopee / 100)
        comissao_marca  = usa_taxa_marca ? valor * (taxa_marca / 100) : 0
        commission_total = comissao_shopee + comissao_marca
    """

    col_valor = colunas.get("valor_compra")
    col_tx_sh = colunas.get("taxa_shopee")
    col_tx_ma = colunas.get("taxa_marca")
    col_com_ma_rs = colunas.get("comissao_marca_rs")

    # Garante que temos séries numéricas (to_num já foi aplicado em preparar_dados)
    if col_valor and col_valor in df.columns:
        valor = pd.to_numeric(df[col_valor], errors="coerce")
    else:
        valor = pd.Series(np.nan, index=df.index)

    if col_tx_sh and col_tx_sh in df.columns:
        taxa_shopee = pd.to_numeric(df[col_tx_sh], errors="coerce")
    else:
        taxa_shopee = pd.Series(0.0, index=df.index)

    if col_tx_ma and col_tx_ma in df.columns:
        taxa_marca = pd.to_numeric(df[col_tx_ma], errors="coerce")
    else:
        taxa_marca = pd.Series(0.0, index=df.index)

    # Flag: deve usar a taxa da marca?
    # Regra: usa taxa da marca SOMENTE se "Comissão do Item da Marca(R$)" existir e for != 0
    if col_com_ma_rs and col_com_ma_rs in df.columns:
        com_ma_rs_raw = pd.to_numeric(df[col_com_ma_rs], errors="coerce")
        usa_taxa_marca = (~com_ma_rs_raw.isna()) & (com_ma_rs_raw != 0)
    else:
        # se não tiver essa coluna, por segurança considera que NÃO usa taxa da marca
        usa_taxa_marca = pd.Series(False, index=df.index)

    # Calcula comissões
    comissao_shopee = valor * (taxa_shopee / 100.0)
    comissao_marca = np.where(usa_taxa_marca, valor * (taxa_marca / 100.0), 0.0)

    # Salva no DataFrame
    df["commission_shopee"] = comissao_shopee
    df["commission_brand"] = comissao_marca
    df["commission_total"] = df["commission_shopee"].fillna(0) + df["commission_brand"].fillna(0)

    # Coluna de debug: se a taxa da marca foi usada ou não
    df["usa_taxa_marca"] = usa_taxa_marca

    diagnostico = {
        "regra": "valor_compra * (taxa_shopee + taxa_marca_condicional)",
        "col_valor_compra": col_valor,
        "col_taxa_shopee": col_tx_sh,
        "col_taxa_marca": col_tx_ma,
        "col_comissao_marca_rs_flag": col_com_ma_rs,
    }

    return df, diagnostico


# =========================
# Relatórios por data
# =========================

def _safe_mean(series: pd.Series) -> Optional[float]:
    vals = pd.to_numeric(series, errors="coerce").dropna()
    if len(vals) == 0:
        return None
    return float(vals.mean())


def _safe_median(series: pd.Series) -> Optional[float]:
    vals = pd.to_numeric(series, errors="coerce").dropna()
    if len(vals) == 0:
        return None
    return float(np.median(vals))


def _safe_percentile(series: pd.Series, q: float) -> Optional[float]:
    vals = pd.to_numeric(series, errors="coerce").dropna()
    if len(vals) == 0:
        return None
    return float(np.percentile(vals, q))


def gerar_relatorios(df: pd.DataFrame, colunas: Dict[str, Optional[str]], diag_global: Dict[str, Any]) -> Dict[str, Any]:
    """
    Gera todos os relatórios, SEM arredondar internamente.
    Arredonda só na exibição dos totais.
    """

    if "data_pedido" not in df.columns:
        return {
            "por_data": {},
            "geral": {"erro": "Coluna 'Horário do pedido' não encontrada ou inválida."},
            "colunas_detectadas": colunas,
            "diagnostico_tecnico": diag_global,
        }

    rel_por_data: Dict[str, Any] = {}

    # Colunas importantes para contagem de pedidos
    col_order_id = colunas.get("order_id")
    col_payment_id = colunas.get("payment_id")
    col_status_pedido = colunas.get("status_pedido")

    # Helper interno: conta pedidos únicos dentro de um grupo (dia)
    def contar_pedidos_unicos_grupo(grupo_local: pd.DataFrame, mask: pd.Series) -> int:
        if col_order_id and col_order_id in grupo_local.columns:
            ids = grupo_local.loc[mask, col_order_id].dropna().astype(str)
        elif col_payment_id and col_payment_id in grupo_local.columns:
            ids = grupo_local.loc[mask, col_payment_id].dropna().astype(str)
        else:
            # fallback: se não tiver ID, conta linhas
            return int(mask.sum())
        return int(ids.nunique())

    for data, grupo in df.groupby("data_pedido"):
        data_str = str(data)

        comm = pd.to_numeric(grupo["commission_total"], errors="coerce")

        # ====== RESUMO GERAL DO DIA (AGORA EM PEDIDOS, NÃO ITENS) ======
        # Máscara de cancelados vinda do preparar_dados
        mask_cancel_local = grupo.get("is_cancelado", pd.Series(False, index=grupo.index))

        # Máscaras de pendente e concluído, baseadas no texto do status
        if col_status_pedido and col_status_pedido in grupo.columns:
            status_norm_local = grupo[col_status_pedido].astype(str).str.lower()

            # aqui você pode refinar conforme forem aparecendo outros textos,
            # mas por enquanto vamos focar em "pendente" e "concluído"
            mask_pendente_local = status_norm_local.str.contains("pendente")
            mask_concluido_local = (
                status_norm_local.str.contains("concluido")
                | status_norm_local.str.contains("concluído")
            )
        else:
            # se não tiver coluna, considera tudo não cancelado como "concluído"
            mask_pendente_local = pd.Series(False, index=grupo.index)
            mask_concluido_local = ~mask_cancel_local

        # garantimos que pendente/concluído não contemplem cancelados
        mask_pendente_local = mask_pendente_local & ~mask_cancel_local
        mask_concluido_local = mask_concluido_local & ~mask_cancel_local

        # pedidos válidos = pendentes + concluídos
        mask_valid_local = mask_pendente_local | mask_concluido_local

        # ---- CONTAGEM EM TERMOS DE PEDIDOS (ID do pedido / pagamento) ----
        pedidos_validos = contar_pedidos_unicos_grupo(grupo, mask_valid_local)
        pedidos_cancelados = contar_pedidos_unicos_grupo(grupo, mask_cancel_local)
        pedidos = pedidos_validos + pedidos_cancelados

        receita_comissao = float(comm.sum()) if pedidos_validos > 0 else 0.0
        media_comissao = _safe_mean(comm)
        p90_comissao = _safe_percentile(comm, 90)

        days_click = grupo.get("days_click_to_order", pd.Series(np.nan, index=grupo.index))
        media_days = _safe_mean(days_click)
        mediana_days = _safe_median(days_click)
        cliques_maiores_7d = int((days_click > 7).sum())

        # ====== CAMP1 ======
        camp1 = grupo[grupo["is_CAMP1"]] if "is_CAMP1" in grupo.columns else grupo.iloc[0:0]
        comm_camp1 = pd.to_numeric(camp1.get("commission_total", pd.Series([], dtype=float)), errors="coerce")
        camp1_resumo = {
            "pedidos": int(len(camp1)),
            "pedidos_validos": int(comm_camp1.notna().sum()),
            "receita_comissao": float(comm_camp1.sum()) if len(comm_camp1) > 0 else 0.0,
            "media_comissao": _safe_mean(comm_camp1),
            "p90_comissao": _safe_percentile(comm_camp1, 90),
            "clique_pedido_media_dias": _safe_mean(camp1.get("days_click_to_order", pd.Series([], dtype=float))),
            "clique_pedido_mediana_dias": _safe_median(camp1.get("days_click_to_order", pd.Series([], dtype=float))),
        }

        # ====== PICO DE RECEITA POR HORA (TOP 3) ======
        if "hora_pedido" in grupo.columns:
            por_hora = (
                grupo.groupby("hora_pedido")["commission_total"]
                .sum()
                .sort_values(ascending=False)
            )
            top3 = []
            for h, val in por_hora.head(3).items():
                top3.append({"hora": int(h), "comissao": float(val)})
        else:
            top3 = []

        # ====== JANELA DE 7 DIAS ======
        days_series = pd.to_numeric(grupo.get("days_click_to_order", pd.Series(np.nan, index=grupo.index)), errors="coerce")
        validos_janela = grupo[(days_series >= 0) & (days_series <= 7)]
        fora_janela = grupo[(days_series > 7) | (days_series < 0)]

        com_janela = float(pd.to_numeric(validos_janela["commission_total"], errors="coerce").sum())
        com_fora = float(pd.to_numeric(fora_janela["commission_total"], errors="coerce").sum())

        # ====== VÁLIDOS x CANCELADOS (por status do pedido) ======
        if "is_valido" in grupo.columns and "is_cancelado" in grupo.columns:
            comm_validos = pd.to_numeric(grupo.loc[grupo["is_valido"], "commission_total"], errors="coerce")
            comm_cancel = pd.to_numeric(grupo.loc[grupo["is_cancelado"], "commission_total"], errors="coerce")
            com_validos = float(comm_validos.sum())
            com_cancel = float(comm_cancel.sum())
        else:
            com_validos = receita_comissao
            com_cancel = 0.0

        # ====== QUEBRAS OPCIONAIS ======

        # Canal
        canal_stats = None
        col_canal = colunas.get("canal")
        if col_canal and col_canal in grupo.columns:
            canal_stats = {}
            for canal, g in grupo.groupby(col_canal):
                c_comm = pd.to_numeric(g["commission_total"], errors="coerce")
                canal_stats[str(canal)] = {
                    "pedidos": int(len(g)),
                    "receita_comissao": float(c_comm.sum()),
                    "media_comissao": _safe_mean(c_comm),
                }

        # Categoria
        categoria_stats = None
        col_categoria = colunas.get("categoria")
        if col_categoria and col_categoria in grupo.columns:
            categoria_stats = {}
            for cat, g in grupo.groupby(col_categoria):
                c_comm = pd.to_numeric(g["commission_total"], errors="coerce")
                categoria_stats[str(cat)] = {
                    "pedidos": int(len(g)),
                    "receita_comissao": float(c_comm.sum()),
                    "media_comissao": _safe_mean(c_comm),
                }

        # Status do comprador (novo x existente)
        status_comprador_stats = None
        col_status_comp = colunas.get("status_comprador")
        if col_status_comp and col_status_comp in grupo.columns:
            status_comprador_stats = {}
            for st, g in grupo.groupby(col_status_comp):
                c_comm = pd.to_numeric(g["commission_total"], errors="coerce")
                status_comprador_stats[str(st)] = {
                    "pedidos": int(len(g)),
                    "receita_comissao": float(c_comm.sum()),
                    "media_comissao": _safe_mean(c_comm),
                }

        # Tipo de atribuição (direta vs indireta por proxy)
        tipo_atribuicao_stats = None
        col_tipo_attr = colunas.get("tipo_atribuicao")
        if col_tipo_attr and col_tipo_attr in grupo.columns:
            tipo_atribuicao_stats = {}
            for at, g in grupo.groupby(col_tipo_attr):
                c_comm = pd.to_numeric(g["commission_total"], errors="coerce")
                tipo_atribuicao_stats[str(at)] = {
                    "pedidos": int(len(g)),
                    "receita_comissao": float(c_comm.sum()),
                    "media_comissao": _safe_mean(c_comm),
                }

        # Tipo de comissão (Offer Type: Shopee Comm, XTRA Comm)
        tipo_comissao_stats = None
        col_offer_type = colunas.get("offer_type")
        col_valor_compra = colunas.get("valor_compra")

        if col_offer_type and col_offer_type in grupo.columns:
            tipo_comissao_stats = {}
            for offer, g_tc in grupo.groupby(col_offer_type):
                vendas = 0.0
                if col_valor_compra and col_valor_compra in g_tc.columns:
                    vendas = float(
                        pd.to_numeric(g_tc[col_valor_compra], errors="coerce").sum()
                    )
                c_comm = pd.to_numeric(
                    g_tc.get("commission_total", pd.Series([], dtype=float)),
                    errors="coerce",
                )
                tipo_comissao_stats[str(offer)] = {
                    "vendas": vendas,
                    "comissao": float(c_comm.sum()),
                    "pedidos": int(len(g_tc)),
                }

        # Valor total em vendas no dia:
        # soma do "Valor de Compra(R$)" apenas para itens válidos (onde existe comissão)
        valor_total_vendas_dia = 0.0
        col_valor = colunas.get("valor_compra")
        if col_valor and col_valor in grupo.columns:
            valor_series = pd.to_numeric(grupo[col_valor], errors="coerce")
            # mesma lógica de "pedidos_validos": linhas com commission_total não nulo
            mask_valid_line = comm.notna()
            valor_total_vendas_dia = float(valor_series[mask_valid_line].sum())

         # Pedidos NÃO pagos (itens que não são válidos nem cancelados)
        pedidos_nao_pagos_dia = int(pedidos - pedidos_validos - pedidos_cancelados)
        if pedidos_nao_pagos_dia < 0:
            pedidos_nao_pagos_dia = 0  # proteção, caso algum arredondamento estranho aconteça

        # ====== MONTAR BLOCO DA DATA ======

        resumo_dia = {
            "data": data_str,
            "resumo": {
                "pedidos": int(pedidos),
                "pedidos_validos": int(pedidos_validos),
                "receita_comissao": round(receita_comissao, 2),
                "media_comissao_por_pedido": round(media_comissao, 2) if media_comissao is not None else None,
                "p90_comissao": round(p90_comissao, 2) if p90_comissao is not None else None,
                "clique_pedido_media_dias": media_days,
                "clique_pedido_mediana_dias": mediana_days,
                "cliques_maiores_7d": cliques_maiores_7d,
                "comissao_pedidos_validos": round(com_validos, 2),
                "comissao_pedidos_cancelados": round(com_cancel, 2),
                "comissao_janela_7_dias": round(com_janela, 2),
                "comissao_fora_janela_7_dias": round(com_fora, 2),
                # NOVO: quantidade de pedidos cancelados nesse dia
                "pedidos_cancelados": pedidos_cancelados,
                # 🔹 NOVOS CAMPOS:
                "pedidos_nao_pagos": pedidos_nao_pagos_dia,
                "valor_total_vendas": round(valor_total_vendas_dia, 2),
            },
            "camp1": camp1_resumo,
            "picos_de_receita_por_hora": top3,
            "quebras": {
                "por_canal": canal_stats,
                "por_categoria": categoria_stats,
                "por_status_comprador": status_comprador_stats,
                "por_tipo_atribuicao": tipo_atribuicao_stats,
                "por_tipo_comissao": tipo_comissao_stats,  # NOVO
            },
        }

        rel_por_data[data_str] = resumo_dia
    # ====== AGREGAÇÃO GLOBAL POR SUB_ID ======
    por_sub_id_global = None
    sub_cols = colunas.get("sub_ids") or []

    if sub_cols:
        sub_totals = {}

        # Percorre cada linha do DataFrame
        for idx, row in df.iterrows():
            # Comissão total da linha (item vendido)
            try:
                comm = float(row.get("commission_total", 0) or 0)
            except Exception:
                comm = 0.0

            if not comm or np.isnan(comm):
                continue

            # Descobre o primeiro Sub_id não vazio nas colunas de sub_id
            sub_val = None
            for colname in sub_cols:
                if not colname or colname not in df.columns:
                    continue
                raw_val = row.get(colname, None)
                if raw_val is None:
                    continue

                s = str(raw_val).strip()
                # Ignora campos vazios ou textos tipo "nan", "none", "-"
                if not s or s.lower() in {"nan", "none", "-"}:
                    continue

                sub_val = s
                break  # usa só o primeiro sub_id encontrado

            if not sub_val:
                continue

            # Acumula comissão e quantidade de itens para esse Sub_id
            atual = sub_totals.get(sub_val, {"comissao": 0.0, "itens": 0})
            atual["comissao"] += comm
            atual["itens"] += 1
            sub_totals[sub_val] = atual

        if sub_totals:
            por_sub_id_global = {
                sub: {
                    "comissao": round(val["comissao"], 2),
                    "itens": int(val["itens"]),
                }
                for sub, val in sub_totals.items()
            }
    # ====== FIM AGREGAÇÃO POR SUB_ID ======

    # ====== RESUMO GERAL ======
    comm_total = pd.to_numeric(df["commission_total"], errors="coerce").dropna()

    # soma total de pedidos cancelados em todas as datas
    pedidos_cancelados_totais = sum(
        dia.get("resumo", {}).get("pedidos_cancelados", 0)
        for dia in rel_por_data.values()
    )

     # ====== RESUMO DE PEDIDOS (válidos/cancelados, vendas, itens) ======
    col_valor_compra = colunas.get("valor_compra")
    col_payment_id = colunas.get("payment_id")
    col_order_id = colunas.get("order_id")
    col_offer_type = colunas.get("offer_type")
    col_status_pedido = colunas.get("status_pedido")
    col_notas_item = colunas.get("notas_item")  # NOVO

    if col_valor_compra and col_valor_compra in df.columns:
        valor_compra_series = pd.to_numeric(df[col_valor_compra], errors="coerce")
    else:
        valor_compra_series = pd.Series(0.0, index=df.index)

    # Máscara de cancelados (já calculada em preparar_dados)
    mask_cancel = df.get("is_cancelado", pd.Series(False, index=df.index))

    # Máscaras de pendente e concluído, baseadas no texto do status
    if col_status_pedido and col_status_pedido in df.columns:
        status_norm = df[col_status_pedido].astype(str).str.lower()

        # "pendente" / "pending"
        mask_pendente = status_norm.str.contains("pendente") | status_norm.str.contains("pending")

        # "concluído" / "completo" / "completed"
        mask_concluido = (
            status_norm.str.contains("concluido")
            | status_norm.str.contains("concluído")
            | status_norm.str.contains("complete")
            | status_norm.str.contains("completed")
        )
    else:
        # Caso não tenha coluna de status, considera tudo que não é cancelado como "concluído"
        mask_pendente = pd.Series(False, index=df.index)
        mask_concluido = df.get("is_valido", pd.Series(True, index=df.index)) & ~mask_cancel

    # Garante que pendentes e concluídos não contemplem linhas canceladas
    mask_pendente = mask_pendente & ~mask_cancel
    mask_concluido = mask_concluido & ~mask_cancel

    # Pedidos válidos = pendentes + concluídos
    mask_valid_orders = mask_pendente | mask_concluido

    # Função auxiliar: conta pedidos únicos usando ID do pedido (ou ID do pagamento se não houver)
    def contar_pedidos_unicos(mask):
        if col_order_id and col_order_id in df.columns:
            ids = df.loc[mask, col_order_id].dropna().astype(str)
        elif col_payment_id and col_payment_id in df.columns:
            ids = df.loc[mask, col_payment_id].dropna().astype(str)
        else:
            # fallback: conta linhas
            return int(mask.sum())
        return int(ids.nunique())

    # Contagens de pedidos (sempre em "pedidos", não em itens)
    pedidos_validos = contar_pedidos_unicos(mask_valid_orders)
    pedidos_pendentes = contar_pedidos_unicos(mask_pendente)
    pedidos_concluidos = contar_pedidos_unicos(mask_concluido)
    pedidos_cancelados = contar_pedidos_unicos(mask_cancel)

    # Valor total em vendas = soma do valor de compra apenas dos pedidos válidos (pendentes + concluídos)
    vendas_total_validas = float(valor_compra_series[mask_valid_orders].sum())

    # ====== TOTAL DE ITENS VENDIDOS (regra das "Notas do item") ======
    # Regra: quantidade de linhas da planilha, exceto:
    # - "Pedido inválido"
    # - "Pedido cancelado pelo vendedor."
    if col_notas_item and col_notas_item in df.columns:
        notas_norm = df[col_notas_item].astype(str).str.lower()

        mask_notas_invalidas = (
            notas_norm.str.contains("pedido inválido")
            | notas_norm.str.contains("pedido invalido")  # sem acento, por segurança
            | notas_norm.str.contains("pedido cancelado pelo vendedor")
        )
    else:
        mask_notas_invalidas = pd.Series(False, index=df.index)

    # Total de itens vendidos = todas as linhas menos as com notas inválidas
    # ====== TOTAL DE ITENS VENDIDOS (regra Shopee + QTD) ======

    col_qtd = colunas.get("qtd", None)

    # Se existir coluna Qtd, usamos ela para somar itens
    if col_qtd and col_qtd in df.columns:
        qtd_series = pd.to_numeric(df[col_qtd], errors="coerce").fillna(0)
    else:
        # Se não existir Qtd, assume quantidade = 1 por linha
        qtd_series = pd.Series(1, index=df.index)

    # Normalização do status para comparar corretamente
    if col_status_pedido and col_status_pedido in df.columns:
        status_norm = df[col_status_pedido].astype(str).str.lower()

        # Linhas válidas: Concluído ou Pendente
        mask_valid_itens = (
            status_norm.str.contains("conclu") |
            status_norm.str.contains("pendente")
        )
    else:
        # Se não tiver coluna de status, assume tudo válido
        mask_valid_itens = pd.Series(True, index=df.index)

    # Excluir itens com notas inválidas
    if col_notas_item and col_notas_item in df.columns:
        notas_norm = df[col_notas_item].astype(str).str.lower()
        mask_notas_invalidas = (
            notas_norm.str.contains("pedido inválido") |
            notas_norm.str.contains("pedido invalido") |
            notas_norm.str.contains("pedido cancelado pelo vendedor")
        )
    else:
        mask_notas_invalidas = pd.Series(False, index=df.index)

    # TOTAL FINAL DE ITENS VENDIDOS
    total_itens_vendidos = int(
        qtd_series[mask_valid_itens & ~mask_notas_invalidas].sum()
    )

    # Taxa média de comissão (comissão / vendas válidas)
    soma_comissao_total = float(comm_total.sum())
    if vendas_total_validas > 0:
        taxa_media_comissao = soma_comissao_total / vendas_total_validas  # fração
    else:
        taxa_media_comissao = None

        
    # ====== TIPO DE COMISSÃO - AGREGADO GERAL ======
    por_tipo_comissao_geral = None
    if col_offer_type and col_offer_type in df.columns:
        por_tipo_comissao_geral = {}
        total_vendas_tipo = 0.0

        for offer, g_tc in df.groupby(df[col_offer_type].astype(str)):
            if col_valor_compra and col_valor_compra in g_tc.columns:
                vendas = float(
                    pd.to_numeric(g_tc[col_valor_compra], errors="coerce").sum()
                )
            else:
                vendas = 0.0

            c_comm = pd.to_numeric(
                g_tc.get("commission_total", pd.Series([], dtype=float)),
                errors="coerce",
            )
            comissao = float(c_comm.sum())

            por_tipo_comissao_geral[str(offer)] = {
                "vendas": round(vendas, 2),
                "comissao": round(comissao, 2),
            }
            total_vendas_tipo += vendas

        if total_vendas_tipo > 0:
            for k, v in por_tipo_comissao_geral.items():
                v["percent_vendas"] = round((v["vendas"] / total_vendas_tipo) * 100.0, 2)

    geral = {
        "comissao_total_geral": round(float(comm_total.sum()), 2),
        "pedidos_totais": int(len(df)),
        "pedidos_cancelados_totais": int(pedidos_cancelados_totais),
        "datas_analisadas": list(rel_por_data.keys()),
        "resumo_pedidos": {
            "pedidos_validos": pedidos_validos,           # Concluídos + pendentes
            "pedidos_concluidos": pedidos_concluidos,     # Apenas concluídos
            "pedidos_pendentes": pedidos_pendentes,       # Apenas pendentes
            "pedidos_cancelados": pedidos_cancelados,     # Cancelados
            "valor_total_vendas": round(vendas_total_validas, 2),
            "total_itens_vendidos": total_itens_vendidos,
        },
    }

    if taxa_media_comissao is not None:
        geral["taxa_media_comissao"] = round(taxa_media_comissao * 100.0, 2)  # em %

    if por_tipo_comissao_geral is not None:
        geral["por_tipo_comissao"] = por_tipo_comissao_geral
        
    if por_sub_id_global is not None:
        geral["por_sub_id"] = por_sub_id_global

    return {
        "por_data": rel_por_data,
        "geral": geral,
        "por_sub_id": por_sub_id_global,
        "colunas_detectadas": colunas,
        "diagnostico_tecnico": diag_global,
    }

# =========================
# Função principal chamada pela rota
# =========================

def process_file(file_obj):
    """
    Função principal usada pelo endpoint /upload.
    1) Lê e prepara o DataFrame
    2) Calcula comissões linha a linha
    3) Gera relatórios por data + resumo geral + diagnóstico técnico
    """
    df = carregar_planilha(file_obj)
    df, colunas_detectadas, diag_prep = preparar_dados(df)
    df, diag_calc = calcular_comissoes(df, colunas_detectadas)

    diag_global = {
        "prep": diag_prep,
        "calc": diag_calc,
    }

    relatorios = gerar_relatorios(df, colunas_detectadas, diag_global)
    return relatorios