# syntax=docker/dockerfile:1

# ---------- Bước 1: build file jar bằng Maven ----------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
COPY .mvn .mvn
COPY src src
# Cache thư mục ~/.m2 giữa các lần build để không tải lại thư viện (test đã chạy riêng ở CI)
RUN --mount=type=cache,target=/root/.m2 mvn -B -q -DskipTests package

# ---------- Bước 2: image chạy, chỉ có JRE + file jar ----------
FROM eclipse-temurin:21-jre
WORKDIR /app

# Không chạy bằng root
RUN useradd --system --create-home --uid 10001 tango \
 && mkdir -p /app/data \
 && chown tango:tango /app/data

COPY --from=build /src/target/tango-*.jar /app/app.jar

USER tango
EXPOSE 8080
# H2 lưu ở ./data/tango.mv.db (tính từ WORKDIR) -> /app/data, gắn volume để dữ liệu không mất khi xoá container
VOLUME ["/app/data"]

ENV JAVA_OPTS="-Xmx512m"
# Tắt /h2-console khi chạy dạng server: trang đó cho sửa thẳng database
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar --spring.h2.console.enabled=false"]
