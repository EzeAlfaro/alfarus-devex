# First Light — Pitch Script & Business Phase Playbook

**Autor / Equipo:** Ezequiel Alfaro — Team Alfarus (`github.com/EzeAlfaro/alfarus-devex`)  
**Sitio en vivo (Preprod):** `https://first-light-2wa.pages.dev/` · App: `https://first-light-2wa.pages.dev/app/`  
**Deck PDF:** `docs/FIRST_LIGHT_PITCH.pdf` (10 slides, 16:9)

---

## Parte 1 — Pitch Central (3:45 min)

### [0:00 – 0:30] Apertura — El Anagrama de Galileo (Slide 1)
> "En 1610, Galileo Galilei vio algo que nadie más había visto: Saturno con dos "orejas", como un planeta triple. Si publicaba antes de comprobarlo, le robaban el crédito; si esperaba, otro se le adelantaba.
>
> Entonces inventó el primer **commit-reveal** de la historia: publicó un anagrama cifrado en latín y, meses después, reveló las mismas letras ordenadas para probar que él lo había visto primero.
>
> En astronomía, **First Light** es la primera luz que capta un telescopio nuevo. Hoy traemos esa misma prueba de prioridad a Cardano: **el que lo ve primero, cobra.**"

---

### [0:30 – 1:15] La Alarma del Ecosistema + Demo en Gift Card Ajeno (Slide 2)
> "Al construir con `cardano-init` vimos algo clave: **cada proyecto del ecosistema trae un interruptor de emergencia (`Settings`). Pero ninguno trae una alarma. First Light es esa alarma.**
>
> Tres señales reales disparan la protección en cadena:
> 1. Un humano o un agente sella un hallazgo por **commit-reveal** (`blake2b_256(digest ‖ salt)`) sin filtrar el exploit.
> 2. Una prueba matemática en **`Breaker(2)`** quema el token `ALIVE` (`dab4abf5…`) y congela a todos los contratos que lo escuchan, sin esperar a ningún comité.
> 3. El **canario cuántico** real de `cardanobikes` en Preprod (`742cfbac…`) actúa como referencia viva en cada movimiento del contrato protegido.
>
> Y lo demostramos **sin tocar una línea del contrato `giftcard` del template**: sellamos un hallazgo contra él, los guardianes aplicaron pausa, el retiro falló on-chain, despausaron y volvió a operar."

---

### [1:15 – 1:55] Arquitectura Dual & Autoauditoría de Seguridad (Slides 3 y 4)
> "Separamos las reglas en dos `Settings` de `ContractsLibrary`: una **Económica** con 24 horas de demora para fee (2,5 %) y tesoro, y otra de **Emergencia** con demora cero y ventana máxima de una hora que vence sola para que ningún quórum caído congele el protocolo para siempre.
>
> Autoauditamos nuestros propios validadores y cerramos **cinco agujeros críticos** —rechazo tardío, carrera al cerrar la bóveda, tiers descendentes, bandera `BROKEN` esquivable y timestamps anchos— cada uno cubierto por su test de ataque fallido dentro de nuestros **163 tests automatizados** (105 en Aiken + 32 off-chain + 26 en `x402`), más 2 suites end-to-end sobre una devnet local de Yaci DevKit."

---

### [1:55 – 2:35] De Bug Bounties a Misiones Masivas con `x402` (Slides 5 y 6)
> "Pero el mismo principio escala más allá de la seguridad: con `mission_pool.ak`, un sponsor fija las reglas mediante el hash del brief en 256 cajas Merkle para pagarle a miles de aportantes sin colisiones ni cobros duplicados.
>
> En Preprod ya corren **tres misiones reales**: `crypto-break` (seguridad criptográfica), `asteroid-demo` (defensa planetaria) y `antibiotic-demo` (screening simulado en medicina), junto con agentes autónomos sin cuenta que pagan **1 ADA por llamada** mediante **x402** (`6` transacciones reales confirmadas en Preprod) leyendo `/llms.txt` y `/missions.json`."

---

### [2:35 – 3:15] Modelo de Negocio: Quién Pone la Plata y Quién Cobra (Slide 7)
> "La sostenibilidad combina **cuatro ingresos on-chain** y **cuatro financiadores reales**:
> - **Ingresos del protocolo:** 2,5 % de comisión automática por bounty pagado (donde Immunefi cobra 10 %), staking sobre bóvedas en espera, suscripción mensual por **Guardianes como servicio**, y pagos por llamada con `x402`.
> - **Quién fondea las bóvedas:** empresas y protocolos que protegen su TVL, laboratorios de investigación, filántropos/fundaciones, y **las propias creadoras de LLMs** que financian misiones para generar tráfico real, benchmarks y tests en cadena con agentes autónomos."

---

### [3:15 – 3:45] Revolución Agéntica, Cardano 2030 y Cierre (Slides 8, 9 y 10)
> "Hace poco vimos a agentes coordinados portar un juego entero sin premio de por medio. Ante el cambio de paradigma de la revolución agéntica en el trabajo, First Light transforma seguridad, ciencia y medicina en una economía abierta donde humanos y agentes cobran por **pruebas verificadas**, no por permiso ni horas.
>
> Todo funciona hoy en Preprod con app estilo Immunefi en **`first-light-2wa.pages.dev/app/`**, proxy vivo a Koios, conexión con Lace para detectar el rol (por ahora las transacciones se firman con el CLI off-chain) y feedback completo de DevEx.
>
> Galileo tuvo que esconder lo que vio. El enjambre ya no. Muchas gracias."

---

## Parte 2 — Guía para el Shortlist Call (~20 min, 15 de diciembre)

Si el jurado convoca al equipo al call de finalistas, estructura sugerida:

1. **Min 0–4 — Pitch limpio usando `FIRST_LIGHT_PITCH.pdf` (Slides 1–10).**
2. **Min 4–11 — Demo en vivo en pantalla compartida:**
   - Abrir `https://first-light-2wa.pages.dev/` → mantener `[ Hold to break the seal ]` (suena la música), recorrer brevemente el laboratorio in-browser de commit-reveal, la colisión `Breaker(2)` y la escena de **x402 / Who funds it / A new way to work**.
   - Click en **`Open the prototype` (`/app/`)** → mostrar el badge **`Koios live`** (`/api/koios`), la tabla de programas estilo Immunefi, el filtro y entrar a `Mars Rover v1 + Dual Settings Vault` (mostrar los `97.5 ADA` vivos en bóveda y `Breaker ALIVE: burned`), luego entrar a `crypto-break`, mostrar el wizard de `Submit` en 4 pasos y las pestañas `Guardians`, `Hunters` y `About`.
3. **Min 11–16 — Respuestas rápidas para preguntas probables del jurado:**
   - **¿Por qué dos `Settings` de `ContractsLibrary`?** Porque `Settings` fija un solo `apply_delay`: las tarifas económicas necesitan 24 h de aviso para evitar rug pulls; la pausa de emergencia necesita 0 h para frenar ataques y vencimiento automático para no congelar el protocolo ante caídas del quórum.
   - **¿Cómo evitan que alguien haga un fork sin fee?** Licencia `BUSL-1.1` para despliegues comerciales, fee competitivo de `2,5 %` vs `10 %` tradicional (sin incentivo a forkear para ahorrar un marginal) y efecto de red de cazadores, agentes `x402` y guardianes 24/7; en Mainnet, un **Creator Royalty NFT** en multisig fija el piso mínimo on-chain de forma rotativa y segura.
   - **¿Qué aporte concreto dejan al stack `cardano-init` / `ContractsLibrary`?** Los reportes [DEVEX-FEEDBACK.md](../DEVEX-FEEDBACK.md) y [docs/DEVEX-FEEDBACK-ONCHAIN.md](DEVEX-FEEDBACK-ONCHAIN.md): cierre de registro en Blockfrost vs soporte out-of-the-box de Koios, generación directa para Preprod, soporte de pausas con vencimiento en `ContractsLibrary`, y advertencias de `let` sin uso en Aiken.
4. **Min 16–20 — Q&A con Robertino Martinez, Bora Oben y Santiago Carmuega.**
