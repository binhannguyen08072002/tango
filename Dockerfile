# syntax=docker/dockerfile:1

# ---------- Bước 1: build file jar bằng Maven ----------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
# Chép pom.xml trước và tải thư viện: bước này chỉ chạy lại khi pom.xml đổi, sửa code không phải tải lại
COPY pom.xml .
COPY .mvn .mvn
RUN --mount=type=cache,target=/root/.m2 mvn -B -q dependency:go-offline
COPY src src
# Test đã chạy riêng ở CI (có cả PostgreSQL), ở đây chỉ đóng gói
RUN --mount=type=cache,target=/root/.m2 mvn -B -q -DskipTests package \
 && cp target/tango-*.jar /src/app.jar

# ---------- Bước 2: tách jar thành các lớp ----------
# Thư viện (~57 MB) hầu như không đổi giữa các lần deploy, code của mình (~1,5 MB) đổi liên tục.
# Mỗi lớp thành một layer riêng của image -> deploy chỉ phải đẩy và kéo lớp code nhỏ.
FROM eclipse-temurin:21-jre AS layers
WORKDIR /layers
COPY --from=build /src/app.jar app.jar
RUN java -Djarmode=tools -jar app.jar extract --layers --launcher --destination extracted

# ---------- Bước 3: image chạy, chỉ có JRE + các lớp ----------
FROM eclipse-temurin:21-jre
WORKDIR /app

# Không chạy bằng root: app có lỗ hổng thì kẻ tấn công cũng không có quyền root trong container
RUN useradd --system --create-home --uid 10001 tango \
 && mkdir -p /app/data \
 && chown tango:tango /app/data

# Thứ tự: lớp ít đổi nhất trước, lớp đổi nhiều nhất sau cùng
COPY --from=layers /layers/extracted/dependencies/ ./
COPY --from=layers /layers/extracted/spring-boot-loader/ ./
COPY --from=layers /layers/extracted/snapshot-dependencies/ ./
COPY --from=layers /layers/extracted/application/ ./

USER tango
EXPOSE 8080
# Chạy không có profile: H2 lưu ở /app/data (docker compose gắn volume vào đây).
# Production đặt SPRING_PROFILES_ACTIVE=prod và các biến JDBC_* -> PostgreSQL.
VOLUME ["/app/data"]

# Bộ nhớ theo giới hạn của container thay vì con số cố định. JVM dùng RAM cho nhiều thứ ngoài heap
# (metaspace chứa class, code cache, stack của từng thread), nên heap không được chiếm gần hết RAM:
#  - MaxRAMPercentage=60: heap tối đa 60% RAM container (gói 512 MB -> ~300 MB), còn ~200 MB cho phần ngoài heap
#  - Xss512k, ReservedCodeCacheSize=64m: giảm bộ nhớ cho stack mỗi thread và code đã biên dịch
#  - ExitOnOutOfMemoryError: hết bộ nhớ thì thoát hẳn để nền tảng khởi động lại, thay vì chạy dở dang
#  - SerialGC: bộ thu gom rác nhẹ nhất, hợp với máy 1 CPU và ít RAM
ENV JAVA_OPTS="-XX:MaxRAMPercentage=60 -Xss512k -XX:ReservedCodeCacheSize=64m -XX:+ExitOnOutOfMemoryError -XX:+UseSerialGC"

# Phiên bản (CI truyền vào sha-<commit>), hiện ở /actuator/info. Đặt cuối cùng: giá trị đổi mỗi lần build
# nên mọi bước sau nó phải chạy lại; ở cuối thì không bước nào phải chạy lại, cache các layer ở trên vẫn dùng được.
ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION}
# Tắt /h2-console khi chạy dạng server: trang đó cho sửa thẳng database
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -cp /app org.springframework.boot.loader.launch.JarLauncher --spring.h2.console.enabled=false"]
