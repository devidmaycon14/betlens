# BetLens + PocketBase

O PocketBase sera a base central da BetLens.

Fluxo desejado:

1. Planilha historica importa dados antigos.
2. APIs futuras atualizam jogos, odds e eventos ao vivo.
3. BetLens consulta o PocketBase.
4. Abel/IA le os dados estruturados para responder perguntas.

## Colecoes principais

### leagues
- name: text
- country: text
- source_key: text

### teams
- name: text
- normalized_name: text
- country: text

### matches
- match_date: date
- home_name: text
- away_name: text
- league_key: text
- status: select PRE, LIVE, FINISHED
- home_goals: number
- away_goals: number
- ht_home_goals: number
- ht_away_goals: number
- result: text

### match_stats
- match_key: text
- home_xg: number
- away_xg: number
- home_possession: number
- away_possession: number
- home_corners: number
- away_corners: number
- total_corners: number
- btts: bool
- first_goal_time: number
- first_goal_team: text

### odds
- match_key: text
- market: text
- odd_home: number
- odd_draw: number
- odd_away: number
- odd_over15: number
- odd_over25: number
- odd_btts: number

### future_matches
- match_date: date
- home_name: text
- away_name: text
- league_key: text
- match_odds_signal: text
- corners_signal: text
- ht_signal: text
- goals_signal: text
- goleada_signal: text
- general_diagnosis: text
- opening_home: number
- opening_draw: number
- opening_away: number

### lay_cs_records
- match_date: date
- country: text
- league: text
- home_name: text
- away_name: text
- radar: text
- final_score: text
- ht_score: text
- reading: text
- diagnosis_01: text
- diagnosis_22: text
