package vn.tango.exception;

/** Không tìm thấy dữ liệu → HTTP 404. */
public class NotFoundException extends RuntimeException {

    public NotFoundException(String message) {
        super(message);
    }
}
