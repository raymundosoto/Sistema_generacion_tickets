import { GoogleGenAI } from "@google/genai";
import { Guest } from "../types";

// Helper to safely get the API key
const getApiKey = (): string => {
  const key = process.env.API_KEY;
  if (!key) {
    console.warn("API_KEY is missing. Gemini features will be mocked or fail.");
    return "";
  }
  return key;
};

export const generateInvitationEmail = async (guest: Guest, eventName: string): Promise<string> => {
  const apiKey = getApiKey();
  // Fallback text without "Subject:" header since we use URL params for that now
  if (!apiKey) return `Hola ${guest.name},\n\nNos complace confirmar tu registro. Por favor, encuentra tus 3 boletos de admisión adjuntos a este correo.\n\nIMPORTANTE: Debes presentar los 3 códigos QR en la entrada.\n\n¡Nos vemos allí!`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = 'gemini-2.5-flash';
    
    const prompt = `
      Escribe una invitación por correo electrónico profesional y cálida para un evento llamado "${eventName}".
      El nombre del invitado es "${guest.name}".
      
      Detalles importantes a incluir:
      1. Confirmar su registro.
      2. Mencionar que su ID de Cuenta es ${guest.accountNumber}.
      3. Instrucción Crucial: Indica explícitamente que deben presentar LOS 3 códigos QR adjuntos en la entrada para obtener acceso.
      4. Manténlo conciso (menos de 150 palabras).
      5. NO incluyas una línea de Asunto. Devuelve SOLO el cuerpo del texto del correo electrónico.
      6. El idioma debe ser ESPAÑOL.
    `;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
    });

    return response.text || "No se pudo generar el contenido del correo.";
  } catch (error) {
    console.error("Gemini Email Error:", error);
    return "Error generando el correo. Por favor verifica tu conexión o clave API.";
  }
};

export const generateEventReport = async (guests: Guest[]): Promise<string> => {
    const apiKey = getApiKey();
    if (!apiKey) return "Falta la clave API. No se puede generar el reporte IA.";

    const total = guests.length;
    const admitted = guests.filter(g => g.entryStatus === 'admitted').length;
    const partial = guests.filter(g => g.entryStatus === 'partial').length;
    
    // Anonymized data summary for the AI
    const dataSummary = {
        totalGuests: total,
        fullyAdmitted: admitted,
        partiallyArrived: partial,
        notArrived: total - admitted - partial
    };

    try {
        const ai = new GoogleGenAI({ apiKey });
        const model = 'gemini-2.5-flash';
        
        const prompt = `
          Eres un asistente de análisis de eventos. Analiza los siguientes datos de asistencia:
          ${JSON.stringify(dataSummary)}
          
          Proporciona un resumen ejecutivo breve del estado actual de asistencia al evento.
          Usa un tono profesional en ESPAÑOL.
          Destaca la tasa de finalización (totalmente admitidos vs total).
          Sugiere si el evento parece estar comenzando lento o si está en pleno apogeo.
        `;
    
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
        });
    
        return response.text || "Falló la generación del reporte.";

    } catch (error) {
        console.error("Gemini Report Error:", error);
        return "No se puede generar el reporte en este momento.";
    }
}