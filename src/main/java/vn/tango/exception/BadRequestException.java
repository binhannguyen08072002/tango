package vn.tango.exception;

/** Yêu cầu không hợp lệ → HTTP 400, message hiển thị thẳng cho người dùng. */
public class BadRequestException extends RuntimeException {

    public BadRequestException(String message) {
        super(message);
    }
}
