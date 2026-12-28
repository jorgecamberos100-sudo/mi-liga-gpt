// La misma liga se ve de dos maneras:
//   página web (navegador): la cancha de fondo, opciones a la izquierda y el recorrido de la cámara
//   app (instalada en el celular): barra de abajo y directo a lo de todos los días
// Para revisar la app sin instalarla: agregar ?modo=app al enlace (y ?modo=web para volver).
const K = "modo-vista";
const pedido = new URLSearchParams(location.search).get("modo");
try { if (window === top && (pedido === "app" || pedido === "web")) sessionStorage.setItem(K, pedido); } catch (e) { /* sin almacenamiento */ }
export function esApp() {
  let m = pedido; try { m = m || sessionStorage.getItem(K); } catch (e) { /* sin almacenamiento */ }
  if (m === "app") return true; if (m === "web") return false;
  return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}
