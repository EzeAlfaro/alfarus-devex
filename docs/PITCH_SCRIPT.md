# First Light — Guion de Pitch (3:45 min)

**Equipo:** Alfarus (`github.com/EzeAlfaro/alfarus-devex`)  
**Track:** Cardano DevX Hackathon 2026 · Cardano Preprod (`cardano-init` + `ContractsLibrary`)

---

## [0:00 – 0:35] Apertura — El Anagrama de Galileo

> "En 1610, Galileo Galilei apuntó su telescopio a Venus y descubrió que tenía fases, igual que la Luna.
>
> Si publicaba sin terminar de verificar, otro podía robarle el mérito; si callaba, otro astrónomo podía adelantársele.
>
> Entonces inventó el primer esquema **commit-reveal** de la historia: le envió a Kepler el anagrama *'Haec immatura a me iam frustra leguntur o.y.'* y, meses después, con la evidencia cerrada, reordenó las mismas letras para revelar *'Cynthiae figuras aemulatur mater amorum'*.
>
> En astronomía, **First Light** es el instante en que un telescopio abre su obturador por primera vez. Nosotros trajimos ese mecanismo a Cardano."

---

## [0:35 – 1:25] "La alarma del ecosistema" (y demo real sobre el Gift Card ajeno)

> "En esta hackatón vimos algo clave: **cada uno de los 187 proyectos tiene un interruptor de emergencia (la pausa de `Settings`). Ninguno tiene una alarma. First Light es la alarma.**
>
> En el centro está **First Light**, y alrededor funcionan tres alarmas reales on-chain:
> 1. **Un humano o agente sella un bug** mediante commit-reveal (`blake2b_256(report_digest ‖ salt)`): en la cadena solo viaja el digest, sin filtrar el exploit.
> 2. **Una prueba matemática (`Breaker`):** cualquiera que presente una colisión de hash quema el token `ALIVE` y frena el protocolo al instante, sin guardianes.
> 3. **El canario cuántico:** nuestro `Rover` exige en cada movimiento el canario cuántico real v2 de `cardanobikes` en Preprod (`742cfbac…145c`); si muere, se congela solo.
>
> Y no es teoría: **protegimos el `giftcard` del template de `cardano-init` sin tocarle una sola línea de código.** Un cazador sella un hallazgo contra el gift card, los guardianes activan su `Settings`, el retiro falla on-chain, se despausa y vuelve a funcionar.
>
> Alrededor de esa alarma, First Light expone conectores *compatibles* —no socios— con el ecosistema: seguros paramétricos (K0NGO, CushionLend Shield), identidad Veridian/KERI, precios de Dwelt, escáner UTXORA y `webhook-relay`."

---

## [1:25 – 2:05] Arquitectura Dual & Autoauditoría

> "Separamos las reglas en dos `Settings` de `ContractsLibrary`:
> - **Settings económica (`apply_delay` ≥ 24 h):** fee en bps y tesoro, leída por `first_light` en cada `Accept` o `Claim`.
> - **Settings de emergencia (`apply_delay = 0`):** una ventana `{paused_at, pause_until}` que vence sola (máximo 1 h), leída por `rover`.
>
> Y al **autoauditar** nuestro propio contrato en Aiken encontramos y cerramos **dos agujeros**:
> 1. Un comité podía esperar al vencimiento para hacer un `Reject` tardío y quedarse con el depósito: acotamos `Reject` a `upper_bound < revealed_at + response_window`.
> 2. Un sponsor podía iniciar el cierre del vault y ganar en carrera a una revelación válida: extendimos `Close` a `closing_from + reveal_window + 2 × response_window`.
> Cada uno tiene su propio test y todo el ciclo corre end-to-end contra **Yaci DevKit**."

---

## [2:05 – 2:50] Cardano 2030: Seguridad como Motor de KPIs

> "El marco estratégico de **Cardano 2030** fija metas concretas: **324 millones de transacciones al año, 1 millón de wallets activas por mes, ~USD 3.000 millones de TVL y al menos 16 millones de ADA anuales de ingresos del protocolo.**
>
> First Light suma directo a los cuatro KPIs:
> - **Transacciones:** cada hallazgo genera 4 o 5 (commit, reveal, pausa, pago), y las Misiones con miles de agentes multiplican ese flujo.
> - **TVL:** los vaults de bounties son capital bloqueado en la cadena puesto en staking.
> - **Usuarios activos:** cada cazador, humano o agente, opera desde su propia wallet activa.
> - **Ingresos:** cada transacción paga fee de red.
>
> Y lo más importante: **la seguridad protege el TVL de todos los demás.** Un solo hackeo grande espanta el capital que Cardano necesita para llegar a 2030."

---

## [2:50 – 3:35] Demo & Cierre — De las Alarmas a las Misiones

> "En nuestro dashboard de Preprod ven el estado en vivo por Koios/Blockfrost, la cuenta regresiva auto-expirable de emergencia, el canario cuántico vivo y `Breaker(2)` encontrando colisiones en milisegundos.
>
> Y hacia adelante, First Light escala hacia **Misiones**:
> **La comunidad mostró que agentes de IA coordinados pueden portar un juego entero de una plataforma a otra. Imaginen ese poder apuntado a la ciencia.**
>
> Como el anagrama de Galileo, **First Light** protege cada descubrimiento hasta que está listo para revelarse — y le da a Cardano la alarma que su ecosistema necesitaba. Muchas gracias."
