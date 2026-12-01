# Diagramas del sistema

## Flujo de autenticación y tanqueos

```mermaid
flowchart TD
    A[Inicio] --> B[Pantalla de login]
    B -->|Email y contraseña| C[Firebase Authentication]
    B -->|Continuar con Google| C
    B -->|Acceso rápido demo| C
    C --> D{¿Autenticado?}
    D -->|No| E[Mostrar error en español]
    E --> B
    D -->|Sí| F[Dashboard privado]
    F --> AUTH[Esperar usuario autenticado y UID]
    AUTH --> READ[Consultar combustible con where UID]
    READ --> NORMALIZE[Normalizar fechas y métricas]
    NORMALIZE --> RECALCULATE[Ordenar por odómetro y recalcular historial]
    RECALCULATE --> REFRESH[Actualizar tabla, cards y gráficos]
    READ -->|Error de lectura con código| E
    F --> G[Ingresar fecha, litros, precio y odómetro]
    G --> H{Validar formulario}
    H -->|Litros no mayores a 0| I[Mostrar error en litros]
    H -->|Precio no mayor a 0| J[Mostrar error en precio]
    H -->|Odómetro no creciente| K[Mostrar error bajo odómetro]
    I --> G
    J --> G
    K --> G
    H -->|Datos válidos| L[Calcular costo, consumo y costo por km]
    L --> Q[Guardar en Firestore con UID]
    Q -->|Éxito| R[Mostrar confirmación y limpiar formulario]
    Q -->|Error| S[Mostrar código y detalle en consola]
    R --> M
    REFRESH --> T{¿Eliminar un tanqueo?}
    T -->|Sí| U[Solicitar confirmación]
    U --> V{¿Confirmar?}
    V -->|Sí| W[Eliminar documento en Firestore]
    W --> M
    V -->|No| REFRESH
    T -->|No| X{¿Cargar datos de ejemplo?}
    X -->|Sí| Y{¿Hay registros?}
    Y -->|Sí| Z[Confirmar inserción de seis registros]
    Y -->|No| AA[Insertar seis registros desde odómetro 15000]
    Z -->|Confirmar| AA
    Z -->|Cancelar| REFRESH
    AA --> M
    X -->|No| AB{¿Cerrar sesión?}
    AB -->|No| F
    AB -->|Sí| AC[Cerrar sesión]
    AC --> B
```

## Arquitectura MVC

```mermaid
flowchart LR
    V[Vista<br/>Login, dashboard y componentes] <-->|Eventos y datos presentados| C[Controlador<br/>Formularios, validación y estado]
    C <-->|Cálculos puros y modelos tipados| M[Modelo<br/>Tanqueo y funciones de cálculo]
    C <-->|Operaciones de acceso a datos| S[Servicios<br/>AuthService y CombustibleService]
    S <-->|SDK AngularFire| F[(Firebase Authentication<br/>Cloud Firestore)]
    G[authGuard] -->|Consulta sesión vía AuthService| S
    R[Rutas Angular] -->|Protege dashboard| G
    R --> V
```