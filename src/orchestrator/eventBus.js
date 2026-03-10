export function emit(event, payload) {
  console.log("emit:", event, payload);
}

export function setDiagnostics(data) {
  console.log("diagnostics:", data);
}
