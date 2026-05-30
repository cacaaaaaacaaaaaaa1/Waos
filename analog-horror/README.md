# Analog Horror - Survival Multiplayer

Juego de terror analógico multijugador en tiempo real. Sobrevive en el bosque con otros excursionistas, construye refugio, caza venados y enfrenta la anomalía.

## Historia

Eres un excursionista que se perdió en el bosque con otros aventureros. Después de acampar, un zorro roba sus pertenencias y solo quedan cosas básicas. Deben explorar, encontrar un laboratorio abandonado, una estación de radio y repararla para pedir ayuda. Pero cuidado... **la anomalía siempre ha estado con ustedes**.

## Características

- **Multijugador 100%** - Juega con amigos en tiempo real via WebSocket
- **Cross-platform** - Funciona en PC y móviles (responsive)
- **Sistema de crafteo** - Fabrica molotovs, vendas, refugios y más
- **Inventario** - Gestiona tus recursos
- **Construcción** - Tala árboles y construye refugios
- **Caza** - Caza venados para obtener comida y materiales
- **Terror analógico** - La anomalía te acecha, hace sonidos y se vuelve invisible
- **Low-poly** - Gráficos simples estilo retro
- **Fases del juego**:
  1. Supervivencia inicial
  2. Exploración del laboratorio y casas abandonadas
  3. Búsqueda de la estación de radio
  4. Noche final - Resiste hasta el amanecer
  5. ¡Rescate!

## Instalación

```bash
cd analog-horror
npm install
```

## Ejecución

### Desarrollo (con auto-reload):
```bash
npm run dev
```

### Producción:
```bash
npm start
```

Luego abre tu navegador en `http://localhost:3000`

## Controles

### PC:
- **WASD / Flechas** - Moverse
- **Click en botones** - Acciones (talar, cazar, recoger, etc.)
- **Enter** - Enviar mensaje de chat
- **Escape** - Cerrar menú de crafteo

### Móvil:
- **Joystick virtual** - Moverse
- **Botones táctiles** - Acciones

## Mecánicas

### Acciones disponibles:
- **Talar Árbol** - Obtiene madera
- **Cazar** - Caza venados cercanos (obtiene carne y piel)
- **Recoger** - Recoge items del suelo
- **Craftear** - Abre el menú de fabricación
- **Esconderse** - Te oculta de la anomalía

### Recetas de crafteo:
- **Molotov**: 1 Botella + 1 Tela + 1 Alcohol
- **Venda**: 2 Tela + 1 Alcohol
- **Refugio**: 10 Madera + 2 Piel

### Items:
- Madera, Carne, Piel, Botella, Tela, Alcohol
- Gasolina, Pieza de Antena, Rifle, Balas
- Botiquín, Cerveza, Cigarrillos, Molotov, Venda

## Entidades

- **Venado** - Presa común, proporciona carne y piel
- **Zorro** - Roba items, esquivo
- **Oso Mutado** - Peligroso, alta vida y daño
- **Anomalía** - Entidad sobrenatural, invisible, hace sonidos detrás de ti

## Tecnología

- **Backend**: Node.js + Express + Socket.IO
- **Frontend**: HTML5 Canvas + JavaScript vanilla
- **Gráficos**: Low-poly 2.5D pseudo-3D
- **Multiplayer**: WebSockets en tiempo real

## Estructura del Proyecto

```
analog-horror/
├── server/
│   └── index.js          # Servidor Node.js + lógica del juego
├── client/
│   ├── index.html        # Interfaz principal
│   ├── js/
│   │   └── game.js       # Cliente del juego
│   ├── models/           # (futuros modelos 3D)
│   └── audio/            # (futuros efectos de sonido)
└── package.json
```

## Próximas Mejoras

- [ ] Modelos 3D low-poly reales (Three.js)
- [ ] Sistema de audio 3D para la anomalía
- [ ] Más recetas de crafteo
- [ ] Laboratorio y cabaña explorables
- [ ] Sistema de combate con rifles
- [ ] IA mejorada para la anomalía
- [ ] Más mutantes
- [ ] Sistema de misiones/story

## License

ISC

---

**¡Cuidado con la anomalía... siempre ha estado contigo!** 👁️
