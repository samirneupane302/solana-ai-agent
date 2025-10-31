export enum LogType {
  INFO = "INFO",
  ERROR = "ERROR",
  WARNING = "WARNING",
  DEBUG = "DEBUG",
}

class Logger {
  public logInfo(message: string) {
    this.log(message, LogType.INFO);
  }

  public logError(message: string) {
    this.log(message, LogType.ERROR);
  }

  public logWarning(message: string) {
    this.log(message, LogType.WARNING);
  }

  public logDebug(message: string) {
    this.log(message, LogType.DEBUG);
  }

  private log(message: string, type: LogType) {
    console.log(this.getLogMessage(message, type));
  }

  private getLogMessage(message: string, type: LogType) {
    return `${new Date().toISOString()}::${type}::${message}`;
  }
}

export default new Logger();
