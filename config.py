# =====================================================================
#  CONFIGURAÇÃO DO ROBÔ: PARTE DE MILHAS
#  (o alerta do Galaxy fica em galaxy/config.json)
#  Edite à vontade: é aqui que você decide o que é "absurdo" pra você.
#  Tudo é comparado sem acento e em minúsculas.
# =====================================================================

# ---------------------------------------------------------------------
# 1) FONTES
# ---------------------------------------------------------------------
# Canais PÚBLICOS do Telegram (só o @ do canal, sem o @).
# O robô lê a página pública t.me/s/<canal>, então não precisa entrar neles.
# Rode `python bot.py --checar-fontes` para ver quais estão respondendo.
CANAIS_TELEGRAM = [
    "promobit",
    "achadosdotb",
    "pelandobr",
]

# Feeds RSS (blogs WordPress costumam ter /feed/)
FEEDS_RSS = [
    "https://passageirodeprimeira.com/feed/",
    "https://www.melhoresdestinos.com.br/feed",
    "https://pontospravoar.com/feed/",
]

# Ignora posts mais velhos que isso (em horas), quando a fonte informa a data
IDADE_MAXIMA_HORAS = 36

# ---------------------------------------------------------------------
# 2) PONTUAÇÃO (só alerta acima do mínimo)
# ---------------------------------------------------------------------
PONTUACAO_MINIMA = 3

# ---------------------------------------------------------------------
# 3) MILHAS
# ---------------------------------------------------------------------
PALAVRAS_MILHAS = [
    "milhas", "milheiro", "smiles", "latam pass", "tudoazul", "azul fidelidade",
    "livelo", "esfera", "tap miles", "avios", "iberia", "aadvantage", "pontos",
    "transferencia bonificada", "passagens", "passagem",
]

# Bônus de transferência a partir deste % é considerado absurdo
BONUS_TRANSFERENCIA_MINIMO = 90

# Preço máximo do milheiro (R$ por 1.000 milhas/pontos) por programa
MILHEIRO_MAXIMO = {
    "smiles": 15.0,
    "latam": 23.0,
    "azul": 15.0,
    "tudoazul": 15.0,
    "livelo": 36.0,
    "esfera": 32.0,
    "tap": 25.0,
    "padrao": 15.0,
}

PALAVRAS_ERRO_TARIFARIO = [
    "erro tarifario", "tarifa erro", "erro de tarifa", "tarifa bugada",
    "passagem bugada", "erro de preco",
]

# ---------------------------------------------------------------------
# 4) ENVIO
# ---------------------------------------------------------------------
MAX_ALERTAS_POR_RODADA = 15
