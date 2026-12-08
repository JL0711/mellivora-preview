/* Spanish for the words the scripts put on screen (labels over the 3D clips, the drawn scenes, buttons).
   The key is the English text written in stage.js / site.js. */
window.MV_TEXT = {
  // buttons
  'Play': 'Reproducir', 'Pause': 'Pausar', 'Close': 'Cerrar', 'Full screen': 'Pantalla completa', 'Sound on': 'Activar sonido', 'Sound off': 'Silenciar', 'Video': 'Video', ' (animation)': ' (animación)',
  // camera headers
  'CAM 01 · PERIMETER': 'CAM 01 · PERÍMETRO', 'CAM 02 · ENTRANCE': 'CAM 02 · ENTRADA', 'CAM 03 · YARD · AFTER HOURS': 'CAM 03 · PATIO · FUERA DE HORARIO', 'CAM 04 · SIDE DRIVEWAY': 'CAM 04 · ACCESO LATERAL', 'CAM 05 · FRONT ENTRANCE': 'CAM 05 · ENTRADA PRINCIPAL',
  'REMOTE GUARD · LIVE VIEW': 'GUARDIA REMOTO · EN VIVO', 'OPERATOR · LIVE VIEW': 'OPERADOR · EN VIVO', 'SITE VIEW · PATROL': 'VISTA DEL SITIO · RONDÍN', 'AI ANALYTICS · ILLUSTRATION': 'ANÁLISIS CON IA · ILUSTRACIÓN', 'STOCK ROOM · ILLUSTRATION': 'BODEGA · ILUSTRACIÓN', 'DECISION SUPPORT · ILLUSTRATION': 'APOYO A DECISIONES · ILUSTRACIÓN', 'HIGH AVAILABILITY · ILLUSTRATION': 'ALTA DISPONIBILIDAD · ILUSTRACIÓN',
  // perimeter
  'PERSON': 'PERSONA', 'PERSON · TRACKING': 'PERSONA · EN SEGUIMIENTO', 'NIGHT VIEW': 'VISIÓN NOCTURNA', 'COLOR · 1.5× ZOOM': 'COLOR · ZOOM 1.5×', 'Activity near irrigation equipment': 'Actividad junto al equipo de riego', 'Operator alerted · clip marked for review': 'Operador avisado · video marcado para revisión',
  // entrance
  'ARRIVAL LOG': 'REGISTRO DE LLEGADAS', 'Person 1 · gate, east side': 'Persona 1 · portón, lado este', 'Person 2 · walkway, west side': 'Persona 2 · pasillo, lado oeste', 'SAVED · SEARCHABLE': 'GUARDADO · SE PUEDE BUSCAR',
  // deterrence
  'You are on camera.': 'Las cámaras lo están grabando.', 'Please leave the area now.': 'Salga de la zona ahora, por favor.', 'MONITORING': 'VIGILANDO', 'ALERT: 3 PEOPLE': 'ALERTA: 3 PERSONAS', 'VOICE WARNING': 'AVISO DE VOZ', 'ALARM ACTIVE': 'ALARMA ACTIVA', 'RESOLVED': 'RESUELTO', 'Area clear': 'Zona despejada', 'Event recorded with video and time': 'Evento guardado con video y hora',
  // vehicle
  'VEHICLE · PARKED': 'VEHÍCULO · ESTACIONADO', 'HUMAN VERIFICATION': 'VERIFICACIÓN HUMANA', 'Is this expected?': '¿Es una visita esperada?', 'Yes: log the visit': 'Sí: registrar la visita', 'No: warn by speaker': 'No: avisar por altavoz', 'Visit verified and recorded': 'Visita verificada y registrada', 'Vehicle, person and time kept together': 'Vehículo, persona y hora guardados juntos',
  // evidence
  'ITEMS MISSING': 'FALTAN OBJETOS', 'Property damage flagged': 'Daño a la propiedad marcado', 'Recording continues · operator notified': 'La grabación sigue · operador avisado', 'EVIDENCE · FRONT ENTRANCE': 'EVIDENCIA · ENTRADA PRINCIPAL', 'Export clip': 'Exportar video', 'Clip saved ✓': 'Video guardado ✓',
  // patrol
  'NOT SEEN BY FIXED CAMERAS': 'FUERA DE LAS CÁMARAS FIJAS', 'ROBOT PATROL': 'RONDÍN DEL ROBOT', 'DRONE': 'DRON', 'FIXED CAMERAS': 'CÁMARAS FIJAS', '+ ROBOT PATROL': '+ RONDÍN DEL ROBOT', '+ ROBOT + DRONE': '+ ROBOT + DRON', 'Patrol finding: person in the east yard': 'Hallazgo: una persona en el patio este', 'Robot and drone views sent to the operator': 'Imágenes del robot y del dron enviadas al operador',
  // analytics
  'Station 1': 'Estación 1', 'Station 2': 'Estación 2', 'Station 3': 'Estación 3', 'Station 3 is below the benchmark': 'La estación 3 está bajo la referencia', 'Worth a look: workflow, stock or equipment': 'Conviene revisar: flujo, material o equipo', 'BUILDING': 'EDIFICIO', 'CARS · 9': 'AUTOS · 9', 'TRUCK': 'CAMIÓN', 'DASHBOARD · SAMPLE VALUES': 'TABLERO · VALORES DE EJEMPLO', 'Vehicles on site': 'Vehículos en sitio',
  // inventory
  'SWITCH': 'SWITCH', 'TECHNICIAN 07': 'TÉCNICO 07', 'LOW STOCK': 'POCAS EXISTENCIAS', 'LOW': 'BAJO', 'INVENTORY · SAMPLE DATA': 'INVENTARIO · DATOS DE EJEMPLO', 'A · Cameras': 'A · Cámaras', 'B · Cables': 'B · Cables', 'C · Switches': 'C · Switches',
  'Check-out · Technician 07 took 1 switch': 'Salida · El técnico 07 tomó 1 switch', 'Check-in · Technician 07 returned 1 switch': 'Entrada · El técnico 07 devolvió 1 switch', 'Report · Dashboard updated': 'Informe · Tablero actualizado',
  // search
  'Recognition & footage search': 'Reconocimiento y búsqueda de video', 'Faces': 'Rostros', 'License plates': 'Placas', 'Footage': 'Grabaciones', 'Seen 3 times in this demo': 'Visto 3 veces en esta demo', 'Entrance camera': 'Cámara de entrada', 'Loading dock': 'Andén de carga', 'Parking lot': 'Estacionamiento', 'Search by plate number': 'Buscar por número de placa', 'SAMPLE DATA ONLY': 'SOLO DATOS DE EJEMPLO',
  // decision support
  'Cameras': 'Cámaras', 'Sensors': 'Sensores', 'Business systems': 'Sistemas del negocio', 'Analysis': 'Análisis', 'THROUGHPUT VS. BENCHMARK · SAMPLE': 'RENDIMIENTO VS. REFERENCIA · EJEMPLO', 'benchmark': 'referencia', 'dip in aisle 3': 'caída en el pasillo 3', 'SUGGESTED ACTION': 'ACCIÓN SUGERIDA', 'Check aisle 3: restock timing and': 'Revisar el pasillo 3: horario de surtido', 'a possible blocked lane.': 'y un posible carril obstruido.', 'Approve': 'Aprobar', 'Dismiss': 'Descartar', 'Approved ✓': 'Aprobado ✓',
  // failover
  'Office': 'Oficina', 'Server room': 'Cuarto de servidores', 'Recovery site': 'Sitio de respaldo', 'Primary: fiber link': 'Principal: enlace de fibra', 'Primary link down': 'Enlace principal caído', 'Backup path, on standby': 'Ruta de respaldo, en espera', 'Backup path carrying traffic': 'El respaldo lleva el tráfico', 'copies of data': 'copias de los datos', 'NORMAL': 'NORMAL', 'FAULT DETECTED': 'FALLA DETECTADA', 'RUNNING ON BACKUP': 'FUNCIONANDO CON RESPALDO', 'RESTORED': 'RESTABLECIDO',
};
window.MV_PATTERNS = [
  [/^PERSON (\d+)$/, 'PERSONA $1'],
  [/^PEOPLE IN VIEW: (\d+)$/, 'PERSONAS EN CUADRO: $1'],
  [/^STATION (\d+) · (\d+) CUP$/, 'ESTACIÓN $1 · $2 VASO'],
  [/^STATION (\d+) · (\d+) CUPS$/, 'ESTACIÓN $1 · $2 VASOS'],
  [/^Visitor (\d+)$/, 'Visitante $1'],
];
