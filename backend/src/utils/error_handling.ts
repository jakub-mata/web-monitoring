import { Response } from "@oak/oak";

function getErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "Bad request. Please check your request again (parameters, path,...).";
    case 403:
      return "Forbidden. You do not have access to this resource. If you believe you do, check your auth again.";
    case 404:
      return "Not found. The requested resource does not exist.";
    case 500:
      return "Internal server error. Please, try again later.";
    default:
      return "An error occured during the handling of your request. Please, try again later.";
  }
}

function createErrorResponse(
  response: Response,
  errorStatus: number,
  optMessage: string | null = null,
) {
  response.status = errorStatus;
  response.headers.set("Content-Type", "application/json");
  response.body = optMessage !== null
    ? {
      "error": getErrorMessage(errorStatus),
    }
    : {
      "error": getErrorMessage(errorStatus),
      "msg": optMessage,
    };
}

export { createErrorResponse };
