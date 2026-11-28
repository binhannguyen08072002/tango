package vn.tango.exception;

/** Dịch vụ bên ngoài tạm thời không dùng được (ví dụ mất mạng) → HTTP 503. */
public class UnavailableException extends RuntimeException {

    public UnavailableException(String message) {
        super(message);
    }
}
