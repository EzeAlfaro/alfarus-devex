# First Light — Guion de Pitch (3:30 min)

**Equipo:** Alfarus (`github.com/EzeAlfaro/alfarus-devex`)  
**Track:** Cardano DevX Hackathon 2026 · Cardano Preprod (`cardano-init` + `ContractsLibrary`)

---

## [0:00 – 0:40] Apertura — El Anagrama de Galileo

> "En 1610, Galileo Galilei apuntó su telescopio a Venus y descubrió que tenía fases, igual que la Luna.
>
> Tenía un dilema: si publicaba sin terminar de verificar, otro podía robarle el mérito o refutarlo; si callaba, otro astrónomo podía adelantársele.
>
> Entonces inventó el primer esquema criptográfico **commit-reveal** de la historia. Le envió a Kepler un anagrama en latín:
> *'Haec immatura a me iam frustra leguntur o.y.'*
>
> Meses después, con la evidencia cerrada, reordenó las mismas letras y reveló:
> *'Cynthiae figuras aemulatur mater amorum'* — Venus imita las figuras de la Luna.
>
> En astronomía, **First Light** es el instante en que un telescopio abre su obturador por primera vez. Nosotros trajimos ese mecanismo a Cardano para resolver la seguridad DeFi."

---

## [0:40 – 1:25] "La alarma del ecosistema"

> "En esta hackatón vimos algo llamativo: **cada uno de los 187 proyectos tiene un interruptor de emergencia (la pausa de `Settings`). Ninguno tiene una alarma. First Light es la alarma.**
>
> En el centro está **First Light**, y alrededor funcionan tres alarmas reales on-chain:
> 1. **Un humano (o agente) sella un bug** mediante commit-reveal (`blake2b_256(report_digest ‖ salt)`): en la cadena solo viaja el digest, sin filtrar el exploit al mempool.
> 2. **Una prueba matemática (`Breaker`):** cualquiera que presente una colisión de hash mintea un token `BROKEN` permanente y frena al consumidor al instante, sin guardianes.
> 3. **Un canario cuántico externo:** nuestro `Rover` exige como reference input el canario cuántico real v2 de `cardanobikes` en Preprod (`742cfbac…145c`); si alguien quiebra la criptografía, el canario muere y el protocolo se congela solo.
>
> Alrededor de esa alarma, First Light expone conectores *compatibles* —no socios— con el ecosistema: seguros paramétricos (K0NGO, CushionLend Shield), identidad (Veridian/KERI), feeds de precios (Dwelt), escáneres (UTXORA) y `webhook-relay`."

---

## [1:25 – 2:10] Arquitectura Dual & Autoauditoría

> "Separamos las reglas en dos instancias de `ContractsLibrary::Settings`:
> - **Settings económica (`apply_delay` ≥ 24 h):** fee en bps y tesoro, leída por el vault de `first_light` en cada `Accept` o `Claim`.
> - **Settings de emergencia (`apply_delay = 0`):** una ventana `{paused_at, pause_until}` con tope máximo que expira sola, leída por `rover`.
>
> Y nos aplicamos nuestra propia medicina: al **autoauditar** nuestro contrato encontramos y cerramos **dos agujeros reales**:
> 1. Un comité podía esperar a que venciera el plazo de respuesta y hacer `Reject` tardío para quedarse con el depósito del hunter: acotamos `Reject` a `upper_bound < revealed_at + response_window`.
> 2. Un sponsor podía iniciar el cierre del vault y ganarle en carrera a una revelación legítima: extendimos `Close` a `closing_from + reveal_window + 2 × response_window`.
> Cada uno quedó blindado con su propio test en Aiken y verificado end-to-end contra **Yaci DevKit**."

---

## [2:10 – 3:10] Demo & Visión: De las Alarmas a las Misiones

> "En nuestro dashboard de Preprod (`first-light.pages.dev`) ven la telemetría en vivo por Koios/Blockfrost, el banner de emergencia con cuenta regresiva que expira sola, el estado vivo del canario cuántico y la prueba en tiempo real de `Breaker(2)` encontrando colisiones en milisegundos.
>
> Y hacia adelante, First Light escala del bug bounty a **Misiones** coordinadas de investigación:
> **La comunidad mostró que agentes de IA coordinados pueden portar un juego entero de una plataforma a otra. Imaginen ese poder apuntado a la ciencia.**
>
> Con First Light, cualquier equipo o investigador puede sellar un hallazgo como Galileo, cobrar sin confiar en un tercero, y darle al ecosistema Cardano la alarma que le faltaba. Muchas gracias."
