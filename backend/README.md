# Backend placeholder

Ovaj folder je rezervisan za budući Spring Boot backend. Backend kod nije deo
trenutne planning faze i još nije implementiran.

Odobrena ciljna osnova je:

- Java 21 LTS
- Maven Wrapper
- Spring Boot modularni monolith
- Spring Web, Spring Data JPA i Bean Validation
- PostgreSQL i Flyway
- OpenAPI
- JUnit 5, Mockito, MockMvc i Testcontainers

Planirana Maven koordinata:

```text
groupId: rs.bakinirecepti
artifactId: backend
name: BakiniRecepti Backend
package: rs.bakinirecepti
```

Pre kreiranja skeleton-a potvrditi otvorena pitanja iz
`docs/12-risks-and-open-questions.md`, naročito authentication scope, recipe
ownership, image storage i deployment cilj.
