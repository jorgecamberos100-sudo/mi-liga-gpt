# Documento de identidad: solo su huella

El número (CURP, INE, pasaporte) nunca se guarda. La base hace una huella con su propio secreto (`app_secret`) y deja a la vista los últimos tres caracteres.
- La misma persona se reconoce aunque escriba el número con guiones, espacios o minúsculas.
- Una huella simple de la CURP se podría adivinar probando números; sin el secreto de la base, no. Ese secreto nadie lo lee desde la app.
- La base rechaza un número completo aunque alguien intente guardarlo directo (`lp_doc_oculto`).
- Lo que no puede evitar: quien tenga acceso total a la base tiene también el secreto.

## Al regresar un respaldo a otra base
Las huellas llegan hechas con el secreto de la base anterior, así que en la nueva no sirven: quedan vacías y el documento se vuelve a capturar (el jugador y su historial no se pierden).
Para conservarlas, **antes** de `restore_league` se pone el mismo secreto: se lee en la anterior con `select salt from app_secret;` y se escribe en la nueva con `update app_secret set salt = '<ese secreto>';`. El secreto no va en el respaldo ni en el repo.
