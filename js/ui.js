/* Interfaz: el HTML de todas las pantallas. Se inserta antes de que corra app.js. */
document.body.insertAdjacentHTML('afterbegin',`
<!-- La puerta. Es la primera pantalla y la unica que se ve sin licencia: el
     banco de preguntas ya no viaja dentro de este archivo, lo entrega la nube
     a quien tiene acceso y desde su propio aparato. -->
<section id="puerta" class="screen on">
  <div class="pwrap">
    <div class="pcard">
      <div class="pbrand"><span class="crest">CONAREME</span></div>
      <h1 class="serif ptit">Residentado Médico</h1>
      <p class="psub" id="pSub">Comprobando tu acceso…</p>

      <div id="pForm" hidden>
        <label class="flabel" for="pMail">Correo</label>
        <input type="email" id="pMail" autocomplete="email" inputmode="email"
               placeholder="tucorreo@ejemplo.com">
        <label class="flabel" for="pPass" style="margin-top:12px">Contraseña</label>
        <input type="password" id="pPass" autocomplete="current-password" placeholder="••••••">
        <button class="start" id="pEntrar">Entrar</button>
        <div class="pmas">
          <button class="plink" id="pCrear">Crear cuenta</button>
          <span class="sep"></span>
          <button class="plink" id="pOlvide">Olvidé mi contraseña</button>
        </div>
        <div class="pora"><span>o</span></div>
        <button class="pgoogle" id="pGoogle">Entrar con Google</button>
      </div>

      <div id="pCuenta" hidden>
        <div class="pquien">Estás dentro como <b id="pQuien">—</b></div>
        <div class="paccs">
          <button class="nbtn" id="pReintentar">Reintentar</button>
          <button class="plink" id="pReenviar" hidden>Reenviar correo de confirmación</button>
          <button class="plink" id="pSalir">Cerrar sesión</button>
        </div>
      </div>

      <div class="aistat" id="pStat" hidden><span class="dot2"></span><span id="pStatTxt"></span></div>
    </div>
  </div>
</section>

<section id="home" class="screen">
  <div class="mast"><div class="wrap">
    <div class="brand">
      <span class="crest">CONAREME</span>
      <h1 class="title serif">Residentado Médico</h1>
    </div>
    <div class="tagline">
      <span>Banco de preguntas de exámenes nacionales</span><span class="dot"></span>
      <span id="rangoAnios">&mdash;</span><span class="dot"></span>
      <span class="pillcount" id="totalCount">&mdash;</span>
      <button class="xbtn" id="vozBtnHome" title="Leer en voz alta">&#128263;</button>
    </div>
  </div></div>

  <div class="wrap">
    <div class="resume" id="resumeBox" hidden>
      <span class="ri">&#8635;</span>
      <div class="rt">
        <div class="rtt">Tienes un simulacro sin terminar</div>
        <div class="rts" id="resumeSub">&mdash;</div>
      </div>
      <div class="ra">
        <button class="go" id="resumeGo">Continuar</button>
        <button id="resumeDrop">Descartar</button>
      </div>
    </div>


    <div class="tab" id="tab-hoy">
    <div id="agHoy"></div>
    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Meta de preguntas y racha</h2><span class="rule"></span></div>
    <div class="dayrow">
      <div class="ring" id="metaRing">
        <svg viewBox="0 0 74 74" aria-hidden="true">
          <defs><linearGradient id="gmeta" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#b8942a"/><stop offset="100%" stop-color="#f2e2a8"/>
          </linearGradient></defs>
          <circle class="bg" cx="37" cy="37" r="32"></circle>
          <circle class="fg" cx="37" cy="37" r="32" id="metaArc" stroke-dasharray="201" stroke-dashoffset="201"></circle>
        </svg>
        <div class="num"><b id="metaNum">0</b><s id="metaOf">/20</s></div>
      </div>
      <div class="daytxt">
        <div class="dayt" id="dayTitle">Empieza tu meta de hoy</div>
        <div class="days" id="daySub">Resuelve preguntas para encender tu racha.</div>
        <div class="metasel" id="metaSel"><span>Meta</span></div>
      </div>
      <div class="dayfire off" id="fireBox">
        <div class="fn" id="fireN">0</div>
        <div class="fl">días seguidos</div>
      </div>
    </div>
    </div>

    <div class="tab" id="tab-semana" hidden>
    <div id="agSemana"></div>
    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Ajusta tu plan</h2><span class="rule"></span></div>
    <div class="panel"><div class="cfg">
      <div class="row2">
        <div class="field">
          <label class="flabel" for="planFecha">Fecha del examen</label>
          <input type="date" id="planFecha">
          <div class="fhint" id="planFechaNota"></div>
        </div>
        <div class="field">
          <label class="flabel" for="planHoras">Horas de estudio al día</label>
          <select id="planHoras">
            <option value="2">2 horas &middot; 1 tema al día</option>
            <option value="4">4 horas &middot; 2 temas al día</option>
            <option value="6">6 horas &middot; 3 temas al día</option>
          </select>
        </div>
      </div>
      <button class="start" id="planGen">Rehacer el plan con mis KPIs &rarr;</button>
      <div class="fhint">Rehace los días que faltan y da más días a lo que peor te sale. Lo que ya hiciste no se toca.</div>
    </div></div>
    </div>

    <div class="tab" id="tab-practicar" hidden>
    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Configura tu simulacro</h2><span class="rule"></span></div>
    <div class="panel"><div class="cfg">
      <div class="field">
        <label class="flabel">Tipo de sesión</label>
        <div class="seg" id="kindSeg">
          <button data-kind="smart" class="on">&#129504; Inteligente</button>
          <button data-kind="free">Práctica libre</button>
          <button data-kind="casos">&#129658; Casos clínicos</button>
          <button data-kind="oficial">&#128220; Examen completo</button>
        </div>
        <div class="fhint" id="kindHint">El sistema elige las preguntas: primero lo vencido, luego tus áreas débiles, y 30% nuevas.</div>
      </div>

      <div id="oficialBox" style="display:none">
      <div class="row2">
        <div class="field">
          <label class="flabel">Examen</label>
          <select id="oficialSelect"></select>
        </div>
        <div class="field">
          <label class="flabel">Tiempo</label>
          <select id="oficialTime">
            <option value="90">1 h 30 min</option>
            <option value="120" selected>2 h</option>
            <option value="150">2 h 30 min</option>
            <option value="180">3 h</option>
            <option value="0">Sin límite</option>
          </select>
        </div>
      </div>
      </div><!-- /oficialBox -->

      <div id="freeBox" style="display:none">
      <div class="field">
        <label class="flabel">Área</label>
        <div class="chips" id="areaChips"></div>
      </div>
      <div class="field">
        <label class="flabel">Especialidad</label>
        <select id="spSelect"></select>
      </div>
      <div class="row2">
        <div class="field">
          <label class="flabel">Años</label>
          <select id="yearSelect">
            <option value="all">Todos los años (2000-2024)</option>
            <option value="2020">Recientes &middot; 2020-2024</option>
            <option value="2015">Últimos 10 &middot; 2015-2024</option>
            <option value="2010">2010-2019</option>
            <option value="2000">Antiguos &middot; 2000-2009</option>
          </select>
        </div>
        <div class="field">
          <label class="flabel">Orden</label>
          <div class="seg" id="orderSeg">
            <button data-order="random" class="on">Aleatorio</button>
            <button data-order="year">Por año</button>
          </div>
        </div>
      </div>
      </div><!-- /freeBox -->

      <div class="row2" id="cuantasBox">
        <div class="field">
          <label class="flabel">N.o de preguntas</label>
          <select id="countSelect">
            <option value="10">10 preguntas</option>
            <option value="20" selected>20 preguntas</option>
            <option value="50">50 preguntas</option>
            <option value="100">100 preguntas</option>
            <option value="0">Todas las disponibles</option>
          </select>
        </div>
        <div class="field">
          <label class="flabel">Retroalimentación</label>
          <div class="seg" id="modeSeg">
            <button data-mode="practice" class="on">Al instante</button>
            <button data-mode="exam">Al final</button>
          </div>
          <div class="fhint" id="modeHint">Te explico cada pregunta apenas la marcas.</div>
        </div>
      </div>
      <button class="start" id="startBtn">Iniciar simulacro &rarr;</button>
      <div class="availnote">Disponibles con esta selección: <b id="availNum">&mdash;</b></div>
    </div></div>

    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Las Fijas</h2><span class="rule"></span></div>
    <div class="panel"><div class="aicfg">
      <div class="agtxt">Preguntas cortas de último repaso. Piensa la respuesta, tócala para verla y marca si la sabías: las que fallas vuelven primero.</div>
      <div class="field"><label class="flabel" for="fijSel">Tema</label><select id="fijSel"></select><div class="fhint" id="fijInfo"></div></div>
      <button class="start" id="fijIr">&#9889; Repasar 20 tarjetas &rarr;</button>
    </div></div>

    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Videos de clase</h2><span class="rule"></span></div>
    <div class="panel"><div class="aicfg">
      <div class="field"><label class="flabel" for="vlSel">Tema</label><select id="vlSel" hidden></select></div>
      <div id="vlBox"></div>
    </div></div>

    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Estudia tus lecturas con IA</h2><span class="rule"></span></div>
    <div class="panel"><div class="aicfg">
      <div style="font-size:13px;color:var(--ink-dim);line-height:1.55;margin-bottom:16px">
        Pega el texto que estés estudiando (una guía, un capítulo, tus apuntes de clase) y la IA
        lo convierte en <b>preguntas tipo residentado</b> que resuelves aquí mismo, con su
        explicación fundamentada en tu propio texto. Cuentan para tu meta diaria y tu XP, pero
        no tocan tus estadísticas del banco oficial. Usa la conexión del <b>Tutor con IA</b> (pestaña Más).
      </div>
      <div class="field">
        <label class="flabel" for="lecTexto">Tu lectura</label>
        <textarea id="lecTexto" rows="7" placeholder="Pega aquí el texto (mínimo unas 10 líneas para preguntas de calidad)..." spellcheck="false"></textarea>
        <div class="fhint"><span id="lecLargo">0</span> caracteres</div>
      </div>
      <div class="row2">
        <div class="field">
          <label class="flabel" for="lecN">N.o de preguntas</label>
          <select id="lecN">
            <option value="3">3 preguntas</option>
            <option value="5" selected>5 preguntas</option>
            <option value="8">8 preguntas</option>
          </select>
        </div>
        <div class="field">
          <label class="flabel" for="lecDif">Estilo</label>
          <select id="lecDif">
            <option value="directa" selected>Conceptos clave</option>
            <option value="clinica">Casos clínicos aplicados</option>
          </select>
        </div>
      </div>
      <button class="start" id="lecGen">Generar preguntas de mi lectura &rarr;</button>
      <div class="aistat" id="lecStat" style="display:none"><span class="dot2"></span><span id="lecStatTxt"></span></div>

      <div class="nbsep"><span>o estudia con lecturas guiadas</span></div>
      <div style="font-size:13px;color:var(--ink-dim);line-height:1.55;margin-bottom:14px">
        Elige un módulo y toca <b>Estudiar</b>: la app te presenta una lectura al azar, la lees con
        calma y recién entonces la IA te hace <b>preguntas solo sobre esa lectura — distintas en
        cada repaso</b>.
      </div>
      <div id="vmBox" style="display:none">
        <div class="field">
          <label class="flabel" for="vmModulo">Módulo (Villamemo incluido en la app)</label>
          <select id="vmModulo"></select>
        </div>
        <div class="field" style="margin-top:2px">
          <label for="vmTema">Tema</label>
          <select id="vmTema"><option value="">Cargando temas…</option></select>
        </div>
        <div class="vmbtns">
          <button class="start" id="vmLeer">&#128214; Leer en orden &rarr;</button>
          <button class="nbtn" id="vmEstudiar">&#127922; Lectura al azar</button>
        </div>
        <div class="fhint" id="vmInfo" style="margin-top:8px"></div>
      </div>
      <div class="nbsep"><span>o pega tu propio material</span></div>
      <div style="font-size:13px;color:var(--ink-dim);line-height:1.55;margin-bottom:14px">
        También puedes pegar arriba un capítulo tuyo y guardarlo: se parte en lecturas y queda
        solo en este navegador.
      </div>
      <div class="bkinfo" id="bibInfo">&mdash;</div>
      <div class="aiacts">
        <button class="go" id="bibEstudiar">&#128214; Estudiar una lectura al azar</button>
        <button id="bibGuardar">&#128190; Guardar texto en la biblioteca</button>
        <button class="peligro" id="bibVaciar" style="display:none">&#128465;&#65039; Vaciar</button>
      </div>
    </div></div>

    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Áreas del banco</h2><span class="rule"></span></div>
    <div class="agrid" id="areaGrid"></div>

    </div>

    <div class="tab" id="tab-kpis" hidden>
    <div id="agKpis"></div>
    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Estado de tu memoria</h2><span class="rule"></span></div>
    <div class="memgrid">
      <div class="memcell due"><div class="ml">Por repasar hoy</div><div class="mv mono" id="mDue">0</div><div class="ms">tocan ahora</div></div>
      <div class="memcell lrn"><div class="ml">Aprendiendo</div><div class="mv mono" id="mLrn">0</div><div class="ms">aún no se afianzan</div></div>
      <div class="memcell dom"><div class="ml">Dominadas</div><div class="mv mono" id="mDom">0</div><div class="ms">intervalo &gt;= 21 días</div></div>
      <div class="memcell new"><div class="ml">Sin ver</div><div class="mv mono" id="mNew">0</div><div class="ms">del banco completo</div></div>
    </div>
    <div class="subpanel">
      <div class="membar" id="memBar"><i></i></div>
      <div class="memnote" id="mNote">Empieza una sesión inteligente para que el sistema aprenda que te cuesta.</div>
    </div>

    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Constancia</h2><span class="rule"></span></div>
    <div class="subpanel">
      <div class="heat" id="heatGrid"></div>
      <div class="heatleg">
        <span id="heatNote">Últimas 13 semanas</span><span style="flex:1"></span>
        <span>menos</span><i class="heatd"></i><i class="heatd l1"></i><i class="heatd l2"></i><i class="heatd l3"></i><i class="heatd l4"></i><span>más</span>
      </div>
    </div>

    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Histórico y nivel</h2><span class="rule"></span></div>
    <div class="kstrip" id="lifeStrip">
      <div class="kcell"><div class="kl">Preguntas resueltas</div><div class="kv mono" id="lfSeen">0</div><div class="ks">en total, histórico</div></div>
      <div class="kcell"><div class="kl">Precisión global</div><div class="kv g mono" id="lfAcc">&mdash;</div><div class="ks" id="lfAccSub">aún sin datos</div></div>
      <div class="kcell"><div class="kl">Especialidad fuerte</div><div class="kv" id="lfBest" style="font-size:17px;line-height:1.2">&mdash;</div><div class="ks" id="lfBestSub">resuelve para ver</div></div>
      <div class="kcell"><div class="kl">Mejor racha</div><div class="kv g mono" id="lfStreak">0</div><div class="ks">respuestas seguidas</div></div>
    </div>

    <div class="lvlbar">
      <div class="lvlmedal" id="lvMedal">&#127891;</div>
      <div class="lvlinfo">
        <div class="lvlname"><span id="lvName">Estudiante</span><i id="lvTag">Nivel 1</i></div>
        <div class="lvltrack"><i id="lvFill"></i></div>
        <div class="lvlsub" id="lvSub">0 XP &middot; siguiente nivel en 150</div>
      </div>
    </div>

    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Logros</h2><span class="rule"></span>
      <span class="mono" style="font-size:12px;color:var(--gold-soft)" id="badgeCount">0/12</span>
    </div>
    <div class="badges" id="badgeGrid"></div>

    </div>

    <div class="tab" id="tab-mas" hidden>
    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Mis clases y Las Fijas</h2><span class="rule"></span></div>
    <div class="panel"><div class="aicfg">
      <div class="agtxt">Tu clave abre los videos de clase y Las Fijas. Los enlaces quedan solo en este equipo y, si entras con tu cuenta, en tu copia privada: no se publican en la página.</div>
      <div class="bkinfo" id="vidInfo">&mdash;</div>
      <div class="field">
        <label class="flabel" for="vidPega">Tu clave o enlace de clases</label>
        <input type="text" id="vidPega" autocomplete="off" spellcheck="false" autocapitalize="none" placeholder="Escribe la clave o pega el enlace">
      </div>
      <div class="aiacts">
        <button class="go" id="vidCarga">&#127916; Cargar mis clases</button>
        <button class="peligro" id="vidQuita">Quitar</button>
      </div>
    </div></div>
    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Tutor con IA</h2><span class="rule"></span></div>
    <div class="panel"><div class="aicfg">
      <div class="field">
        <label class="flabel">Modo de conexión</label>
        <div class="seg" id="aiModeSeg">
          <button data-aimode="proxy" class="on">Servidor propio</button>
          <button data-aimode="direct">Clave personal</button>
        </div>
      </div>

      <div id="aiProxyBox">
        <div class="field">
          <label class="flabel">URL de tu Cloud Function</label>
          <input type="text" id="aiProxyUrl" placeholder="https://us-central1-tu-proyecto.cloudfunctions.net/explicar" autocomplete="off" spellcheck="false">
        </div>
        <div style="font-size:12.5px;color:var(--ink-dim);line-height:1.55">
          Recomendado. La clave de Anthropic vive en el servidor (Firebase Functions), nunca en el navegador.
          Cualquiera que use la app obtiene explicaciones sin configurar nada. Revisa <b style="color:var(--gold-soft)">firebase/README.md</b> del repositorio para desplegarlo.
        </div>
      </div>

      <div id="aiDirectBox" style="display:none">
        <div class="warn">
          <b>Advertencia:</b> tu clave se guarda solo en este navegador (localStorage) y viaja directo a api.anthropic.com.
          No la uses en una computadora compartida y nunca la pegues en el código del repositorio.
        </div>
        <div class="field">
          <label class="flabel">Tu API key de Anthropic</label>
          <input type="password" id="aiKey" placeholder="sk-ant-..." autocomplete="off" spellcheck="false">
        </div>
      </div>

      <div class="field" style="margin-top:18px">
        <label class="flabel">Modelo</label>
        <select id="aiModel">
          <option value="claude-haiku-4-5">Claude Haiku 4.5 &middot; rápido y económico</option>
          <option value="claude-sonnet-5">Claude Sonnet 5 &middot; explicaciones más profundas</option>
        </select>
      </div>

      <div class="field" style="margin-top:18px">
        <label class="flabel">Cuando aparece la explicación</label>
        <div class="seg" id="aiAutoSeg">
          <button data-auto="wrong" class="on">Si fallo</button>
          <button data-auto="always">Siempre</button>
          <button data-auto="manual">Al tocar</button>
        </div>
        <div class="fhint" id="aiAutoHint">Sale sola cuando te equivocas. En las que aciertas queda el botón por si quieres profundizar.</div>
      </div>

      <div class="aistat" id="aiStat"><span class="dot2"></span><span id="aiStatTxt">Sin configurar &mdash; el modo local sigue funcionando.</span></div>

      <div class="aiacts">
        <button class="go" id="aiSave">Guardar y probar</button>
        <button id="aiClear">Borrar configuración</button>
      </div>

      <details class="howto">
        <summary>Como conseguir cada opción</summary>
        <ol>
          <li><b>Servidor propio (Firebase):</b> despliega la función incluida en <code>firebase/</code>. Requiere plan Blaze, pero el uso típico entra en la capa gratuita.</li>
          <li><b>Clave personal:</b> entra a <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">platform.claude.com/settings/keys</a>, agrega saldo en Billing, crea una API key y pegala arriba. Ojo: la API se paga aparte de la suscripción de claude.ai.</li>
          <li>Sin ninguna de las dos, el simulacro sigue dando retroalimentación detallada en modo local.</li>
        </ol>
      </details>
    </div></div>
    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Tu cuenta en la nube</h2><span class="rule"></span></div>
    <div class="panel"><div class="aicfg">
      <div style="font-size:13px;color:var(--ink-dim);line-height:1.55;margin-bottom:16px">
        Opcional. Si entras con tu cuenta, tu progreso se guarda en Firebase y te sigue
        entre el celular y la computadora. Sin cuenta la app funciona igual de completa,
        solo que el avance vive unicamente en este navegador.
      </div>
      <div class="bkinfo" id="nbInfo">&mdash;</div>
      <div id="nbFuera">
        <div class="aiacts">
          <button class="go" id="nbEntrar">Entrar con Google</button>
        </div>
        <div class="nbsep"><span>o con tu correo</span></div>
        <!-- novalidate: la validacion nativa solo frena al boton de enviar, no al
             de crear cuenta, y al frenarlo deja en pantalla el aviso anterior.
             Se valida abajo, igual para los dos caminos. -->
        <form id="nbForm" novalidate>
          <div class="row2">
            <div class="field">
              <label class="flabel" for="nbMail">Correo</label>
              <input type="email" id="nbMail" placeholder="tucorreo@ejemplo.com" autocomplete="email" spellcheck="false" autocapitalize="none">
            </div>
            <div class="field">
              <label class="flabel" for="nbPass">Contrase&ntilde;a</label>
              <input type="password" id="nbPass" placeholder="mínimo 6 caracteres" autocomplete="current-password">
            </div>
          </div>
          <div class="aiacts">
            <button type="submit" class="go" id="nbMailIn">Entrar</button>
            <button type="button" id="nbMailNew">Crear cuenta</button>
          </div>
        </form>
        <button type="button" class="nblink" id="nbReset">Olvide mi contrase&ntilde;a</button>
      </div>
      <div class="aiacts" id="nbDentro" style="display:none">
        <button class="go" id="nbSync">&#8635; Sincronizar ahora</button>
        <button id="nbSalir">Cerrar sesión</button>
      </div>
      <div class="aistat" id="nbStat"><span class="dot2"></span><span id="nbStatTxt">Sin cuenta &mdash; tu progreso vive solo en este navegador.</span></div>

      <details class="howto">
        <summary>Que se guarda y como se combina</summary>
        <ol>
          <li>Puedes entrar con <b>Google</b> o con <b>correo y contraseña</b>, lo que prefieras. Si abriste la página desde WhatsApp u otra app, usa el correo: Google no permite su ingreso en esos navegadores.</li>
          <li>Se guarda solo tu <b>progreso</b>: memoria de repasos, días de actividad, XP y logros. Ni las preguntas ni ninguna clave de IA salen de tu navegador.</li>
          <li>Al entrar en un equipo nuevo, lo que traes se <b>combina</b> con lo que ya había: en cada pregunta gana el repaso más reciente, así que no se pisa nada.</li>
          <li>Las <b>reglas de Firestore</b> hacen que cada quien solo pueda leer y escribir su propio documento.</li>
          <li>Sin conexión la app sigue entera; al volver la señal se sincroniza sola.</li>
        </ol>
      </details>
    </div></div>

    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Lleva la app en tu celular</h2><span class="rule"></span></div>
    <div class="panel"><div class="aicfg">
      <div style="font-size:13px;color:var(--ink-dim);line-height:1.55;margin-bottom:16px">
        Instálala como una app de verdad: abre a pantalla completa, funciona <b>sin conexión</b> y
        te manda un <b>recordatorio diario</b> para que no se te corte la racha.
      </div>
      <div class="bkinfo" id="pwaInfo">&mdash;</div>
      <div class="aiacts">
        <button class="go" id="pwaInstalar" style="display:none">&#128241; Instalar la app</button>
        <button class="go" id="notiActiva">&#128276; Activar recordatorio diario</button>
        <button id="notiPrueba" style="display:none">Probar notificación</button>
      </div>
      <div class="field" id="notiHoraBox" style="display:none;margin-top:14px;margin-bottom:0">
        <label class="flabel" for="notiHora">Hora del recordatorio</label>
        <select id="notiHora">
          <option value="7">7:00 a. m.</option>
          <option value="12">12:00 m.</option>
          <option value="17">5:00 p. m.</option>
          <option value="19" selected>7:00 p. m.</option>
          <option value="20">8:00 p. m.</option>
          <option value="21">9:00 p. m.</option>
        </select>
      </div>
      <div class="aistat" id="pwaStat" style="display:none"><span class="dot2"></span><span id="pwaStatTxt"></span></div>
    </div></div>

    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Respaldo de tu progreso</h2><span class="rule"></span></div>
    <div class="panel"><div class="aicfg">
      <div style="font-size:13px;color:var(--ink-dim);line-height:1.55;margin-bottom:16px">
        Tu avance vive en este navegador. Si cambias de equipo, borras datos o usas modo incógnito, se pierde.
        Descarga un respaldo cada cierto tiempo y guardalo donde quieras.
      </div>
      <div class="bkinfo" id="bkInfo">&mdash;</div>
      <div class="aiacts">
        <button class="go" id="bkExport">&#11015; Descargar respaldo</button>
        <button id="bkImport">&#11014; Restaurar desde archivo</button>
        <button class="peligro" id="bkBorrar">&#128465;&#65039; Borrar historial</button>
      </div>
      <input type="file" id="bkFile" accept="application/json,.json" style="display:none">
      <div class="aistat" id="bkStat" style="display:none"><span class="dot2"></span><span id="bkStatTxt"></span></div>
    </div></div>

    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Fuentes confiables</h2><span class="rule"></span></div>
    <div class="panel"><div class="cfg">
      <div style="font-size:13px;color:var(--ink-dim);line-height:1.55;margin-bottom:16px">
        Bibliografía de referencia y portales oficiales para estudiar cada área: los textos que
        usan las facultades y las guías de los organismos sanitarios. Los enlaces van a los
        portales oficiales; verifica siempre la edición o norma vigente.
      </div>
      <div id="fuentesBox"></div>
    </div></div>

    </div>
  </div>

  <div class="foot"><div class="wrap">
    Preguntas de exámenes CONAREME &middot; las claves provienen del compendio original.
  </div></div>
  <nav class="tabbar" id="tabbar" aria-label="Secciones">
    <button data-tab="hoy"><i>&#128197;</i>Hoy</button>
    <button data-tab="semana"><i>&#128256;</i>Semana</button>
    <button data-tab="practicar"><i>&#128221;</i>Practicar</button>
    <button data-tab="kpis"><i>&#128202;</i>KPIs</button>
    <button data-tab="mas"><i>&#9881;&#65039;</i>Más</button>
  </nav>
</section>

<section id="quiz" class="screen">
  <div class="qbar">
    <div class="wrap">
      <button class="xbtn" id="exitBtn">&larr; Salir</button>
      <!-- El indicador de posicion es tambien el disparador del navegador:
           abre la cuadricula sin ocupar un boton extra en una barra ya llena. -->
      <button class="qpos" id="qposBtn" aria-expanded="false" aria-controls="qgrid"
              title="Ver todas las preguntas">Pregunta <b id="qNow">1</b> / <span id="qTot">20</span> <i class="cv">&#9662;</i></button>
      <button class="xbtn fbtog" id="fbToggle" title="Cambiar cuando ves la retroalimentación">
        <span class="fbi">&#128161;</span><span class="fbl">Al instante</span>
      </button>
      <button class="xbtn" id="vozBtn" title="Leer en voz alta">&#128263;</button>
      <span class="spacer"></span>
      <div class="livekpi">
        <span class="lk combo" id="lkCombo" title="Combo" style="display:none">&#128293; <b id="lkComboN">0</b></span>
        <span class="lk ok" title="Correctas">&#10003; <b id="lkOk">0</b></span>
        <span class="lk bad" title="Incorrectas">&#10007; <b id="lkBad">0</b></span>
        <span class="lk xp mono" id="lkXp" title="XP de la sesión">+0</span>
        <span class="lk time mono" id="lkTime">00:00</span>
      </div>
    </div>
  </div>
  <div class="pbar"><i id="pFill"></i></div>
  <div class="wrap">
    <div class="qgrid" id="qgrid" hidden>
      <div class="qgh">
        <span class="qgt">Todas las preguntas</span>
        <span class="qgl"><i class="gk done"></i>respondida</span>
        <span class="qgl"><i class="gk"></i>en blanco</span>
        <span class="qgl"><i class="gk mark"></i>marcada</span>
      </div>
      <div class="qgg" id="qgg"></div>
      <div class="qgf">
        <span id="qgCount">&mdash;</span>
        <button class="nbtn prime" id="qgFinish">Entregar simulacro</button>
      </div>
    </div>
    <div class="qcard">
    <div class="qtags">
      <span class="tag sp" id="tSp">&mdash;</span>
      <span class="tag ar" id="tAr">&mdash;</span>
      <span class="tag yr" id="tYr">&mdash;</span>
      <span class="tag nuevo" id="tSrs" style="display:none">&mdash;</span>
      <button class="tag marcar" id="markBtn" aria-pressed="false"
              title="Marcar para volver después">&#9873; Marcar</button>
    </div>
    <div class="qtext" id="qText">&mdash;</div>
    <div class="opts" id="opts"></div>
    <!-- Los atajos existian pero eran invisibles. Solo se muestran donde hay
         teclado de verdad: en el celular serian ruido. -->
    <div class="atajos">
      <span><kbd>1</kbd>&ndash;<kbd id="atajoUlt">4</kbd> responder</span>
      <span class="sep"></span><span><kbd>&larr;</kbd><kbd>&rarr;</kbd> moverte</span>
      <span class="sep"></span><span><kbd>M</kbd> marcar</span>
      <span class="sep"></span><span><kbd>Esc</kbd> mapa de preguntas</span>
    </div>

    <div class="fbk" id="fbk">
      <div class="fbk-head">
        <span class="fbk-ico" id="fbkIco">&#10003;</span>
        <div class="fbk-titles">
          <div class="fbk-t" id="fbkTitle">&mdash;</div>
          <div class="fbk-s" id="fbkSub">&mdash;</div>
        </div>
        <span class="fbk-xp" id="fbkXp">+0 XP</span>
      </div>
      <div class="fbk-body" id="fbkBody"></div>
      <div class="fbk-act">
        <button class="mini ai" id="aiAsk">&#10024; Explicame por que</button>
        <button class="mini" id="fbkNext">Siguiente &rarr;</button>
      </div>
      <div class="aiout" id="aiOut"></div>
    </div>

    <div class="qnav">
      <button class="nbtn" id="prevBtn">&larr; Anterior</button>
      <button class="nbtn prime" id="nextBtn">Siguiente &rarr;</button>
    </div>
  </div></div>
</section>

<section id="results" class="screen">
  <div class="wrap">
    <div class="rhead">
      <div class="rverd" id="rVerd">Simulacro completado</div>
      <div class="rscore serif"><span id="rScore">0</span><span class="of" id="rOf">/0</span></div>
      <div class="racc">Precisión <b id="rAcc">0%</b></div>
    </div>
    <div class="rkpi">
      <div class="rk"><div class="rkl">Correctas</div><div class="rkv" style="color:var(--ok)" id="rOk">0</div></div>
      <div class="rk"><div class="rkl">Incorrectas</div><div class="rkv" style="color:var(--bad)" id="rBad">0</div></div>
      <div class="rk"><div class="rkl">Tiempo total</div><div class="rkv mono" id="rTime">0:00</div></div>
      <div class="rk"><div class="rkl">Racha max.</div><div class="rkv g mono" style="color:var(--gold-soft)" id="rStreak">0</div></div>
    </div>
    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Rendimiento por especialidad</h2><span class="rule"></span></div>
    <div class="bd" id="bdList"></div>
    <div class="shead"><span class="en">&#10022;</span><h2 class="serif">Revisión de preguntas</h2><span class="rule"></span>
      <button class="chip rev-toggle" id="filterWrong">Solo falladas</button>
    </div>
    <div class="review" id="reviewList"></div>
    <div class="rbtns">
      <button class="nbtn prime" id="retryWrong">Repetir falladas</button>
      <button class="nbtn" id="newQuiz">Nuevo simulacro</button>
      <button class="nbtn" id="homeBtn">Inicio</button>
    </div>
  </div>
</section>

<section id="lectura" class="screen">
  <div class="qbar"><div class="wrap">
    <button class="xbtn" id="bibSalir">&larr; Salir</button>
    <span class="qpos" id="bibMeta">Lectura</span>
    <span class="spacer"></span>
    <button class="xbtn" id="bibOir" title="Escuchar esta lectura">&#128266; Escuchar</button>
    <span class="qpos" id="bibVeces"></span>
  </div></div>
  <div class="wrap"><div class="qcard">
    <div class="qtags">
      <span class="tag sp">&#128214; Lectura guiada</span>
      <span class="tag ar" id="bibFuente">Tu biblioteca</span>
    </div>
    <h2 class="serif" id="bibTitulo" style="font-size:clamp(20px,4vw,27px);line-height:1.25;margin-bottom:14px"></h2>
    <div class="leccuerpo" id="bibCuerpo"></div>
    <div class="lnav" id="bibNav" hidden>
      <button class="nbtn" id="bibPrev">&larr; Anterior</button>
      <button class="nbtn" id="bibNext">Siguiente &rarr;</button>
    </div>
    <button class="start" id="bibPlan" hidden></button>
    <button class="start" id="bibListo">&#9989; Ya la leí &mdash; hazme preguntas &rarr;</button>
    <div class="aistat" id="bibStat" style="display:none"><span class="dot2"></span><span id="bibStatTxt"></span></div>
  </div></div>
</section>

<div id="netBar"></div>
<div id="burst"></div>
<div id="toast"><span class="ti" id="toastIco">&#127942;</span><div><div class="tl">Logro desbloqueado</div><div class="tt" id="toastTxt">&mdash;</div></div></div>
<div class="vmod" id="vidModal" hidden role="dialog" aria-modal="true" aria-labelledby="vidTit"><div class="vcaja">
  <div class="vcab"><b id="vidTit"></b><button class="xbtn" id="vidCierra">&#10005; Cerrar</button></div>
  <div id="vidCuerpo"></div>
</div></div>
<div class="vmod" id="fijModal" hidden role="dialog" aria-modal="true" aria-labelledby="fijTit"><div class="vcaja">
  <div class="vcab"><b id="fijTit"></b><button class="xbtn" id="fijCierra">&#10005; Cerrar</button></div>
  <div id="fijCuerpo"></div>
</div></div>
`);
