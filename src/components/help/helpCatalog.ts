export type HelpTopicId =
  | 'corner-pin'
  | 'keyframes'
  | 'curves'
  | 'masks'
  | 'crop-lasso'
  | 'shapes-roundness'
  | 'charts'
  | 'chroma-key'
  | 'outline'
  | 'audio-dsp'
  | 'transitions'
  | 'timeline-adapt';

export interface HelpControlGuide {
  readonly label: string;
  readonly description: string;
}

export interface HelpTopic {
  readonly id: HelpTopicId;
  readonly title: string;
  readonly summary: string;
  readonly demoCaption: string;
  readonly controls: ReadonlyArray<HelpControlGuide>;
  readonly steps: ReadonlyArray<string>;
}

export const HELP_TOPICS: Record<HelpTopicId, HelpTopic> = {
  'corner-pin': {
    id: 'corner-pin',
    title: 'Corner Pin (Perspectiva)',
    summary:
      'Mueve cada una de las 4 esquinas de una imagen o vídeo de forma independiente para encajarlo en pantallas inclinadas, carteles o crear efectos 3D.',
    demoCaption: 'Arrastra las esquinas del ejemplo para ver cómo se deforma la perspectiva.',
    controls: [
      { label: 'SI / SD / ID / II', description: 'Desplazamiento horizontal y vertical de cada esquina.' },
      { label: 'Activar perspectiva', description: 'Enciende o apaga la deformación sin perder tus coordenadas.' },
      { label: 'Animar con keyframes', description: 'Crea estados distintos en el tiempo para morphing progresivo.' },
    ],
    steps: [
      'Activa Corner Pin y pulsa «Editar en visor».',
      'Arrastra los 4 controladores circulares sobre el vídeo.',
      'Avanza el cabezal y mueve de nuevo las esquinas para animarlo.',
    ],
  },
  keyframes: {
    id: 'keyframes',
    title: 'Keyframes (Fotogramas clave)',
    summary:
      'Guardan el valor de una propiedad en un instante exacto. BreatheCut calcula automáticamente todos los fotogramas intermedios.',
    demoCaption: 'El objeto se desplaza suavemente entre el diamante inicial y el final.',
    controls: [
      { label: 'Diamante ◇ / ◆', description: 'Añade o quita un punto de animación en el cabezal actual.' },
      { label: 'Diamantes en la pista', description: 'Haz clic para ir al punto o arrastra para cambiar su momento.' },
      { label: 'Auto-keyframe', description: 'Al mover en el visor una propiedad ya animada, se guarda sola.' },
    ],
    steps: [
      'Coloca el cabezal al inicio y pulsa ◇ junto a la propiedad.',
      'Avanza en la línea de tiempo y cambia el valor o mueve el elemento en el visor.',
      'Pulsa reproducir para ver la transición automática.',
    ],
  },
  curves: {
    id: 'curves',
    title: 'Curvas de interpolación',
    summary:
      'Controlan cómo acelera o frena una animación entre dos keyframes: constante, suave, con rebote, elástica o totalmente personalizada.',
    demoCaption: 'Compara cómo se mueve cada esfera con el mismo tiempo inicial y final.',
    controls: [
      { label: 'Suave / Smooth', description: 'Arranque y parada progresivos para movimientos naturales.' },
      { label: 'Rebote / Elástico', description: 'Añade energía y peso físico al final de la animación.' },
      { label: 'Bézier personalizado', description: 'Arrastra los puntos P1 y P2 para diseñar tu propia aceleración.' },
    ],
    steps: [
      'Selecciona un keyframe en el Inspector o en la línea de tiempo.',
      'Elige un estilo rápido o ajusta los manejadores en el gráfico.',
      'Observa la bola de prueba antes de reproducir el clip.',
    ],
  },
  masks: {
    id: 'masks',
    title: 'Máscaras',
    summary:
      'Ocultan o revelan partes de una capa usando formas rectangulares, circulares, poligonales o trazos libres. Puedes combinar varias y suavizar sus bordes.',
    demoCaption: 'La máscara recorta suavemente el área visible según el desvanecimiento.',
    controls: [
      { label: 'Desvanecimiento', description: 'Suaviza la transición entre lo visible y lo oculto.' },
      { label: 'Expansión', description: 'Agranda o encoge la zona recortada sin redibujar.' },
      { label: 'Invertir máscara', description: 'Muestra el exterior en lugar del interior.' },
    ],
    steps: [
      'Añade una máscara y elige su forma.',
      'Ajusta posición, tamaño, desvanecimiento o dibuja con lazo.',
      'Usa ◇ junto a desvanecimiento o posición para animar una revelación.',
    ],
  },
  'crop-lasso': {
    id: 'crop-lasso',
    title: 'Recorte y Lazo libre',
    summary:
      'Elimina zonas sobrantes de una imagen o vídeo: rectangular, por proporción (16:9, 1:1, 9:16), poligonal punto a punto o trazando a mano alzada con lazo.',
    demoCaption: 'El trazo del lazo aísla únicamente el área seleccionada.',
    controls: [
      { label: 'Rectangular / Proporción', description: 'Recorta bordes con precisión o bloqueando aspecto.' },
      { label: 'Lazo libre', description: 'Dibuja un contorno directamente sobre el visor.' },
      { label: 'Invertir selección', description: 'Convierte la zona recortada en un hueco transparente.' },
    ],
    steps: [
      'Abre Recorte y elige «Lazo» o «Poligonal».',
      'Pulsa «Dibujar en visor» y traza el contorno alrededor del sujeto.',
      'Cierra el trazo o pulsa «Invertir» si quieres recortar el centro.',
    ],
  },
  'shapes-roundness': {
    id: 'shapes-roundness',
    title: 'Formas y Redondeo animado',
    summary:
      'Crea rectángulos, tarjetas, elipses, triángulos, polígonos, estrellas, flechas o formas libres. El redondeo de esquinas puede animarse con keyframes.',
    demoCaption: 'Un cuadrado puede transformarse progresivamente en tarjeta redondeada o círculo.',
    controls: [
      { label: 'Redondeo de esquinas', description: 'Suaviza las esquinas de 0 px hasta la mitad del tamaño.' },
      { label: 'Lados / Punta', description: 'Configura polígonos, estrellas o tamaño de flechas.' },
      { label: 'Relleno y contorno', description: 'Cambia colores y grosor en cualquier momento.' },
    ],
    steps: [
      'Crea una forma desde el panel lateral «Formas».',
      'En el Inspector, activa ◇ en Redondeo al inicio (0 px).',
      'Avanza el cabezal y sube el redondeo para ver la transformación.',
    ],
  },
  charts: {
    id: 'charts',
    title: 'Gráficas animadas',
    summary:
      'Inserta gráficas reales editables (barras, líneas, área, circular, anillo, progreso, medidor y contador) con animación de crecimiento automática.',
    demoCaption: 'Las barras crecen progresivamente desde cero hasta sus valores reales.',
    controls: [
      { label: 'Datos editables', description: 'Añade, edita, colorea o elimina filas de valores.' },
      { label: 'Modo de animación', description: 'Elige Crecimiento, Fundido, Deslizar o Sin animación.' },
      { label: 'Etiquetas y leyenda', description: 'Activa o desactiva textos, prefijos, sufijos y leyenda.' },
    ],
    steps: [
      'Elige una plantilla en la pestaña «Gráficas».',
      'Modifica el título, los colores y los valores desde el Inspector.',
      'Ajusta la duración de la animación de entrada.',
    ],
  },
  'chroma-key': {
    id: 'chroma-key',
    title: 'Croma (Fondo verde/azul)',
    summary:
      'Convierte en transparente un color de fondo para superponer personas u objetos sobre otros vídeos o fondos.',
    demoCaption: 'Al subir la tolerancia desaparece el fondo y el suavizado evita bordes duros.',
    controls: [
      { label: 'Color clave', description: 'Selecciona el tono exacto del fondo a eliminar.' },
      { label: 'Tolerancia', description: 'Controla qué tan amplio es el rango de color eliminado.' },
      { label: 'Antireflejo (Spill)', description: 'Reduce el halo verde o azul en el contorno del sujeto.' },
    ],
    steps: [
      'Añade el efecto Croma al clip con fondo uniforme.',
      'Elige el color del fondo y sube tolerancia hasta limpiarlo.',
      'Ajusta suavizado y antireflejo para integrar los bordes.',
    ],
  },
  outline: {
    id: 'outline',
    title: 'Contorno (Modo A y B)',
    summary:
      'Añade un borde alrededor del elemento completo (Modo A) o siguiendo la silueta exacta de su transparencia (Modo B, ideal para PNG y croma).',
    demoCaption: 'Modo A rodea el rectángulo; Modo B sigue la forma real del objeto recortado.',
    controls: [
      { label: 'Modo A (Marco)', description: 'Dibuja un borde limpio en los límites del cuadro.' },
      { label: 'Modo B (Silueta alfa)', description: 'Detecta la transparencia real del personaje o sticker.' },
      { label: 'Grosor y suavizado', description: 'Define si el contorno es nítido o tipo halo.' },
    ],
    steps: [
      'Añade el efecto Contorno al clip.',
      'Selecciona Modo B si tu imagen tiene fondo transparente.',
      'Ajusta color, grosor y opacidad.',
    ],
  },
  'audio-dsp': {
    id: 'audio-dsp',
    title: 'Procesamiento de audio',
    summary:
      'Mejora la claridad de tu voz y música con ecualizador de 5 bandas, reducción de ruido básica, compresión, limitador, reverb, eco y cambio de tono.',
    demoCaption: 'El ecualizador ajusta graves, medios y agudos en tiempo real.',
    controls: [
      { label: 'Ecualizador', description: 'Enciende el interruptor y elige un preset o mueve cada banda.' },
      { label: 'Compresión y limitador', description: 'Equilibra partes suaves y evita distorsión en picos.' },
      { label: 'Voz y ambiente', description: 'Cambia el tono, añade eco o usa presets creativos.' },
    ],
    steps: [
      'Selecciona un clip de vídeo o audio.',
      'Activa solo los interruptores que necesites en la sección Audio.',
      'Escucha los cambios al vuelo durante la reproducción.',
    ],
  },
  transitions: {
    id: 'transitions',
    title: 'Transiciones',
    summary:
      'Suavizan la entrada o salida de un clip mediante fundidos, deslizamientos, zoom, barridos, iris, distorsión o desenfoque.',
    demoCaption: 'Arrastra una transición directamente al borde izquierdo o derecho del clip.',
    controls: [
      { label: 'Entrada / Salida', description: 'Aplica la transición al principio o al final del fragmento.' },
      { label: 'Curva e intensidad', description: 'Personaliza el ritmo y fuerza del movimiento.' },
      { label: 'Duración', description: 'Controla cuántos segundos dura el paso entre escenas.' },
    ],
    steps: [
      'Abre la pestaña «Transic.» y previsualiza el estilo.',
      'Arrástrala al borde de un clip o pulsa Aplicar.',
      'Ajusta su duración y curva desde el Inspector.',
    ],
  },
  'timeline-adapt': {
    id: 'timeline-adapt',
    title: 'Línea de tiempo adaptable',
    summary:
      'Adapta la altura y el zoom según lo que estés haciendo: compacta para encuadrar el vídeo o expandida para trabajar con precisión en capas y keyframes.',
    demoCaption: 'Arrastra el borde superior de la línea de tiempo o alterna los modos rápidos.',
    controls: [
      { label: 'Separador superior', description: 'Arrastra hacia arriba o abajo para cambiar la altura.' },
      { label: 'Compacto / Expandido / Solo', description: 'Cambia el espacio con un clic sin cerrar paneles.' },
      { label: 'Zoom horizontal y vertical', description: 'Acerca fragmentos y regula la altura de todas las pistas.' },
    ],
    steps: [
      'Usa «Compacto» al ajustar el visor y «Expandido» al editar audio o keyframes.',
      'Pulsa el ojo en cada pista para ocultar o mostrar capas.',
      'Pulsa «Ajustar» para adaptar automáticamente la altura al contenido.',
    ],
  },
};
