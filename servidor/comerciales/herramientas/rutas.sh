# Donde esta cada cosa. Se puede cambiar con variables: COM_NODE (carpeta con node_modules), COM_PY (python con numpy y scipy), COM_TOMAS (frases grabadas; si no, salida/<liga>/tomas)
AQUI=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd); BASE=$(dirname "$AQUI"); REPO=$(cd "$BASE/../.." && pwd)
export COM_NODE=${COM_NODE:-$AQUI} COM_PY=${COM_PY:-python3} REPO
