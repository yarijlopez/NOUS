---
name: nous-data
description: "Persistencia de NOUS en PostgreSQL 17: esquema lógico de DOMAIN_MODEL, implantación incremental por entrega, migraciones versionadas, roles de migración y de ejecución, entornos nous_dev, nous_test, nous_app y nous_app_verify con marcas verificables, repositorios, transacciones, integridad, retención, copias y restauración. Úsala siempre que toques el esquema, una migración, un repositorio, la conexión, la retención, las copias o cualquier script de aprovisionamiento de bases."
metadata:
  version: "1.0.0"
  tipo: "A"
  proyecto: "NOUS"
---

# nous-data

Memory es la única dueña del esquema y de las migraciones (AD-26, AD-27). Las 54 tablas de DOMAIN_MODEL son el diseño completo; cada entrega crea **solo** las suyas.

## Carga progresiva

1. Primero `docs/DOMAIN_MODEL.md` sección 11.8 (entrega por tabla): confirma que la tabla pertenece a la entrega en curso.
2. La tabla concreta en la sección 11.4 (busca su nombre; no leas todas). Convenciones: secciones 11.1 y 11.2.
3. Privilegios, integridad y retención: secciones 11.5, 11.6 y 11.7. Entornos: sección 14.
4. Mecanismos: `docs/ARCHITECTURE.md` secciones 16.2 a 16.6; copias en 16.10; consistencia en la sección 21.

## Procedimiento

1. Comprueba la entrega de la tabla o columna (sección 11.8). Si es posterior, no la crees.
2. Escribe la migración siguiendo expansión y contracción; anota las destructivas para su aprobación.
3. Accede a los datos mediante puertos de repositorio en Memory o los puentes de AD-26.
4. Consultas parametrizadas o con Drizzle; `jsonb` validado con Zod.
5. Prueba las migraciones y repositorios contra PostgreSQL 17 en `nous_test`, después de `EnvironmentGuard`.
6. Eliminaciones solo mediante las funciones de mantenimiento (DOMAIN_MODEL sección 11.7).

## Restricciones

- No crees bases, roles ni contraseñas, ni ejecutes migraciones fuera de `nous_test`, sin autorización expresa de la usuaria.
- No toques otras instancias (por ejemplo, PostgreSQL 18 portable) ni bases de otros proyectos.
- Sin superusuario para NOUS y sin `ON DELETE CASCADE` (DM-08).
- Ningún secreto en tablas de configuración.

## Comprobaciones

```text
npm run typecheck
npm test
```

Las pruebas de integración de datos se omiten, con motivo registrado, mientras `nous_test` no esté aprovisionada.

## Criterios de aceptación

- Solo existen las tablas de la entrega en curso.
- Las migraciones son reproducibles y reversibles según su anotación.
- `EnvironmentGuard` detiene cualquier prueba cuyo destino no sea de pruebas.

## Errores frecuentes

- Generar las 54 tablas de golpe.
- Conectarse con el rol de migración en tiempo de ejecución.
- Borrar filas directamente en lugar de usar las funciones de mantenimiento.
- Confiar en el nombre de la base sin comprobar la marca de entorno.
